//! Application host: owns the engine, renderer and terminal, and runs the
//! event loop that drives every example. The Rust counterpart of the TS
//! `CliRenderer`.

use std::io::Write;
use std::time::{Duration, Instant};

use bettertui_engine::engine::Engine;

use bettertui_engine::event_bus::Key;
use bettertui_engine::render::Renderer;
use bettertui_engine::taffy::LayoutResult;
use bettertui_engine::tree::{Color, NodeId};

use crossterm::event::{self as ct_event, Event as CtEvent, KeyCode, KeyEventKind, KeyModifiers};
use crossterm::terminal::{self as ct_terminal};

/// Key event handed to screens and widgets, mirroring the TS `KeyEvent` shape.
pub type KeyEvent = bettertui_engine::event_bus::KeyEvent;

/// A screen consumes keys/ticks and paints itself through `app`.
pub trait Screen {
    fn on_key(&mut self, app: &mut App, key: KeyEvent);
    fn on_resize(&mut self, app: &mut App, width: u16, height: u16);
    fn on_tick(&mut self, app: &mut App);
}

/// Target frame interval of the event loop (~30 fps).
const TICK: Duration = Duration::from_millis(33);

pub struct App {
    engine: Engine,
    renderer: Renderer,
    out: Option<std::io::Stdout>,
    captured: Vec<u8>,
    /// Last full `LayoutProps` set per node, so widgets can flip
    /// `display` without losing the rest of the layout.
    layouts: std::collections::HashMap<NodeId, bettertui_engine::taffy::LayoutProps>,
    width: u16,
    height: u16,
    started: Instant,
    first_draw: Option<Duration>,
    needs_redraw: bool,
    running: bool,
    exit_code: i32,
    title: Option<String>,
}

impl App {
    /// Initialises raw mode, enters the alternate screen and creates the
    /// engine + renderer sized to the current terminal.
    pub fn new() -> Result<Self, String> {
        ct_terminal::enable_raw_mode().map_err(|e| e.to_string())?;
        let mut out = std::io::stdout();
        // Alternate screen + hide cursor; the engine backend manages frames
        // from here on.
        let _ = out.write_all(b"\x1b[?1049h\x1b[?25l");
        let _ = out.flush();

        let (width, height) = ct_terminal::size().unwrap_or((80, 24));

        let mut app = Self {
            engine: Engine::new(),
            renderer: Renderer::new(width, height),
            out: Some(out),
            captured: Vec::new(),
            layouts: std::collections::HashMap::new(),
            width,
            height,
            started: Instant::now(),
            first_draw: None,
            needs_redraw: true,
            running: true,
            exit_code: 0,
            title: None,
        };
        app.size_root_to_viewport();
        Ok(app)
    }

    /// Creates a terminal-free app for tests: frames are captured in memory
    /// instead of being written to stdout (TS `createTestRenderer`
    /// counterpart).
    pub fn new_headless(width: u16, height: u16) -> Self {
        let mut app = Self {
            engine: Engine::new(),
            renderer: Renderer::new(width, height),
            out: None,
            captured: Vec::new(),
            layouts: std::collections::HashMap::new(),
            width,
            height,
            started: Instant::now(),
            first_draw: None,
            needs_redraw: true,
            running: true,
            exit_code: 0,
            title: None,
        };
        app.size_root_to_viewport();
        app
    }

    /// Sizes the tree root to the full viewport, mirroring the TS renderer
    /// root. Without this the root auto-sizes to its flow content, and
    /// absolutely-positioned children (which do not contribute to auto size)
    /// would leave it at 0x0 — a size the engine treats as fully culled.
    fn size_root_to_viewport(&mut self) {
        let root = self.engine.arena().root();
        let layout = bettertui_engine::taffy::LayoutProps {
            width: Some(bettertui_engine::taffy::Sizing::Percent(1.0)),
            height: Some(bettertui_engine::taffy::Sizing::Percent(1.0)),
            ..bettertui_engine::taffy::LayoutProps::default()
        };
        self.engine.set_layout(root, layout);
    }

    /// All output captured by a headless app.
    pub fn captured_output(&self) -> &[u8] {
        &self.captured
    }

    /// Dumps the last render tree (testing/diagnostics).
    pub fn render_tree_dump(&self) -> String {
        let tree = self.renderer.render_tree();
        let mut out = format!("objects: {}\n", tree.len());
        for obj in tree.iter() {
            let b = &obj.bounds;
            out.push_str(&format!(
                "  node {:?} x={} y={} w={} h={} visible={} text={:?}\n",
                obj.id,
                b.x,
                b.y,
                b.width,
                b.height,
                obj.is_visible(),
                obj.text
                    .as_deref()
                    .map(|t| t.chars().take(12).collect::<String>()),
            ));
        }
        out
    }

    /// Layout results from the most recent frame (testing/diagnostics).
    pub fn renderer_layouts(
        &self,
    ) -> std::collections::HashMap<NodeId, bettertui_engine::taffy::LayoutResult> {
        self.renderer.layout_sync().results().clone()
    }

    /// The engine command/tree facade.
    pub fn engine(&mut self) -> &mut Engine {
        &mut self.engine
    }

    /// Root node of the render tree.
    pub fn root(&self) -> NodeId {
        self.engine.arena().root()
    }

    /// Terminal width in cells.
    pub fn width(&self) -> u16 {
        self.width
    }

    /// Terminal height in cells.
    pub fn height(&self) -> u16 {
        self.height
    }

    /// Marks the frame dirty so the next loop iteration repaints.
    pub fn request_render(&mut self) {
        self.needs_redraw = true;
    }

    pub fn set_background_color(&mut self, color: Color) {
        self.renderer.set_background_color(color);
        self.request_render();
    }

    pub fn set_terminal_title(&mut self, title: &str) {
        self.title = Some(title.to_string());
        let seq = format!("\x1b]0;{title}\x07");
        self.write_out(seq.as_bytes());
    }

    fn write_out(&mut self, bytes: &[u8]) {
        match &mut self.out {
            Some(out) => {
                let _ = out.write_all(bytes);
                let _ = out.flush();
            }
            None => self.captured.extend_from_slice(bytes),
        }
    }

    /// Sets the renderer screen mode (alternate/main/split-footer).
    pub fn set_screen_mode(&mut self, mode: bettertui_engine::protocol::ScreenMode) {
        self.renderer.set_screen_mode(mode);
        self.renderer.render_full(self.engine.arena_mut());
        self.request_render();
    }

    pub fn resize(&mut self, width: u16, height: u16) {
        self.width = width;
        self.height = height;
        self.renderer.resize(width, height);
        self.size_root_to_viewport();
        self.renderer.render_full(self.engine.arena_mut());
        self.request_render();
    }

    /// Computed layout of a node from the most recent frame (parent-relative
    /// taffy values, exactly as the engine stores them).
    pub fn layout_of(&self, id: NodeId) -> Option<LayoutResult> {
        self.renderer.layout_sync().results().get(&id).copied()
    }

    /// Screen-space (absolute) rectangle of a node, accumulated from the
    /// parent-relative taffy layouts up to the root.
    pub fn absolute_layout_of(&self, id: NodeId) -> Option<LayoutResult> {
        let results = self.renderer.layout_sync().results();
        let arena = self.engine.arena();
        let mut layout = *results.get(&id)?;
        let mut current = arena.get(id).and_then(|node| node.parent);
        let mut depth = 0;
        while let Some(parent) = current {
            depth += 1;
            if depth > 64 {
                break;
            }
            if let Some(parent_layout) = results.get(&parent) {
                layout.x = layout.x.saturating_add(parent_layout.x);
                layout.y = layout.y.saturating_add(parent_layout.y);
            }
            current = arena.get(parent).and_then(|node| node.parent);
        }
        Some(layout)
    }

    /// Render pipeline access for post-processing passes (images, plasma).
    pub fn add_render_pass(&mut self, pass: Box<dyn bettertui_engine::render::RenderPass>) {
        self.renderer.pipeline_mut().add_pass(pass);
    }

    /// Runs a full repaint on the next draw.
    pub fn invalidate_frame(&mut self) {
        self.renderer.render_full(self.engine.arena_mut());
    }

    /// Records the full layout of a node (call after `set_layout`).
    pub fn track_layout(&mut self, id: NodeId, layout: bettertui_engine::taffy::LayoutProps) {
        self.layouts.insert(id, layout);
    }

    /// Current tracked layout of a node.
    pub fn tracked_layout(&self, id: NodeId) -> Option<bettertui_engine::taffy::LayoutProps> {
        self.layouts.get(&id).copied()
    }

    /// Time to first drawn frame, once available.
    pub fn time_to_first_draw(&self) -> Option<Duration> {
        self.first_draw
    }

    /// Total elapsed time since the app started.
    pub fn elapsed(&self) -> Duration {
        self.started.elapsed()
    }

    pub fn quit(&mut self) {
        self.running = false;
    }

    pub fn quit_with_code(&mut self, code: i32) {
        self.running = false;
        self.exit_code = code;
    }

    pub fn is_running(&self) -> bool {
        self.running
    }

    /// Runs the event loop against a screen until it quits.
    pub fn run_loop(&mut self, screen: &mut dyn Screen) -> i32 {
        while self.running {
            let has_event = ct_event::poll(TICK).unwrap_or(false);
            if has_event {
                match ct_event::read() {
                    Ok(CtEvent::Key(kt)) => {
                        if kt.kind == KeyEventKind::Press
                            && let Some(key) = convert_key(kt)
                        {
                            screen.on_key(self, key);
                        }
                    }
                    Ok(CtEvent::Resize(width, height)) => {
                        self.resize(width, height);
                        screen.on_resize(self, width, height);
                    }
                    Ok(CtEvent::FocusGained)
                    | Ok(CtEvent::FocusLost)
                    | Ok(CtEvent::Mouse(_))
                    | Ok(CtEvent::Paste(_)) => {}
                    Err(_) => {}
                }
            }

            screen.on_tick(self);

            if self.needs_redraw {
                self.draw();
            }
        }
        self.exit_code
    }

    /// Renders one frame and writes the encoded ANSI to stdout.
    pub fn draw(&mut self) {
        self.needs_redraw = false;
        self.engine.begin_frame();
        self.engine.commit_frame();
        let frame = self.renderer.render(self.engine.arena_mut());
        if frame.output_data.is_empty() {
            return;
        }
        if self.first_draw.is_none() {
            self.first_draw = Some(self.started.elapsed());
        }
        self.write_out(&frame.output_data);
    }

    /// Repaints everything on the next draw (full refresh).
    pub fn force_full_redraw(&mut self) {
        self.renderer.render_full(self.engine.arena_mut());
        self.request_render();
    }

    /// Restores the terminal: leaves the alternate screen, shows the cursor,
    /// disables raw mode.
    pub fn shutdown(&mut self) {
        self.write_out(b"\x1b[?1049l\x1b[?25h");
        if self.out.is_some() {
            let _ = ct_terminal::disable_raw_mode();
        }
    }
}

/// Maps a crossterm key press onto the engine `Key` vocabulary.
fn convert_key(kt: crossterm::event::KeyEvent) -> Option<KeyEvent> {
    use bettertui_engine::event_bus::{Key, Modifiers};

    let modifiers = Modifiers {
        ctrl: kt.modifiers.contains(KeyModifiers::CONTROL),
        shift: kt.modifiers.contains(KeyModifiers::SHIFT),
        alt: kt.modifiers.contains(KeyModifiers::ALT),
        meta: kt.modifiers.contains(KeyModifiers::META),
    };

    let key = match kt.code {
        KeyCode::Char('c') if modifiers.ctrl => Key::Character('c'),
        KeyCode::Char(ch) if modifiers.ctrl => Key::Ctrl(ch),
        KeyCode::Char(ch) => Key::Character(ch),
        KeyCode::Enter => Key::Enter,
        KeyCode::Esc => Key::Escape,
        KeyCode::Backspace => Key::Backspace,
        KeyCode::Delete => Key::Delete,
        KeyCode::Tab => Key::Tab,
        KeyCode::BackTab => Key::Tab,
        KeyCode::Up => Key::ArrowUp,
        KeyCode::Down => Key::ArrowDown,
        KeyCode::Left => Key::ArrowLeft,
        KeyCode::Right => Key::ArrowRight,
        KeyCode::Home => Key::Home,
        KeyCode::End => Key::End,
        KeyCode::PageUp => Key::PageUp,
        KeyCode::PageDown => Key::PageDown,
        KeyCode::F(n) => Key::F(n),
        KeyCode::Insert
        | KeyCode::Null
        | KeyCode::CapsLock
        | KeyCode::ScrollLock
        | KeyCode::NumLock
        | KeyCode::PrintScreen
        | KeyCode::Pause
        | KeyCode::Menu
        | KeyCode::KeypadBegin
        | KeyCode::Media(_)
        | KeyCode::Modifier(_) => return None,
    };

    Some(KeyEvent::new(key, NodeId::default()).with_modifiers(modifiers))
}

/// True when the key is Ctrl+C — the universal quit binding.
pub fn is_ctrl_c(key: &KeyEvent) -> bool {
    matches!(key.key, Key::Character('c') | Key::Ctrl('c')) && key.modifiers.ctrl
}
