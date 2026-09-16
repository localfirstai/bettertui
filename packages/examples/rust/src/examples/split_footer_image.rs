//! Split Footer Image demo — Rust port of `splitFooterImage.example.ts`.
//!
//! Alternate-screen chrome (header " Split Footer — Image Demo ", footer hint
//! bar) around side-by-side text/code/markdown streaming panes and a
//! 44-column image panel painting a live half-block image. The TS demo
//! decodes PNG assets; the engine-only Rust build instead cycles five
//! procedural pixel sources — gradient, plasma, waves, rings, checker —
//! through the same `▀` half-block technique (`N`/`P`/arrow keys cycle,
//! `R` reseeds the animation phase).
//!
//! The image is painted by a `HalfBlockPass` driven from a shared
//! `Arc<AtomicU32>` clock: the example stores the elapsed phase each tick and
//! re-tracks the image bounds from `app.layout_of` through shared atomic
//! state, because the app host exposes only `add_render_pass` and cannot hand
//! back the registered pass.

use std::sync::Arc;
use std::sync::atomic::{AtomicU32, Ordering};
use std::time::{Duration, Instant};

use crate::app::{App, KeyEvent, is_ctrl_c};
use crate::types::ExampleApp;
use crate::widgets::prelude::*;

use bettertui_engine::event_bus::Key;
use bettertui_engine::framebuffer::FrameBuffer;
use bettertui_engine::render::{PassPriority, PassResult, RenderPass, RenderPassContext};
use bettertui_engine::syntax::global_highlighter;
use bettertui_engine::taffy::{AlignItems, FlexDirection, JustifyContent};
use bettertui_engine::text::TextAlign;
use bettertui_engine::tree::{BorderStyle, Color, NodeId, Overflow};

/// Chrome metrics from the TS demo.
const HEADER_HEIGHT: u16 = 3;
const FOOTER_HEIGHT: u16 = 3;
const IMAGE_PANEL_WIDTH: u16 = 44;

/// Pause before a finished streaming pane loops back to its first chunk.
const PANE_RESTART_DELAY: Duration = Duration::from_millis(1200);

/// Streaming cadence for the three panes (TS `targetFps`-paced demo loop).
const PANE_INTERVAL_MS: u64 = 180;

/// `PixelSource` family: cycled procedural patterns.
const KIND_PATTERNS: u8 = 2;

/// Pattern names shown in the info line (TS asset names → source names).
const PATTERN_NAMES: [&str; 5] = ["gradient", "plasma", "waves", "rings", "checker"];

/// TS `SCENARIOS` chunk sequences, verbatim.
const SCENARIO_CHUNKS: [&[&str]; 3] = [
    &[
        "Text chunks can la",
        "nd mid-word, mid-space, o",
        "r mid-newline. LongTokenWithoutNatural",
        "Breaks_1234567890_keeps_growing while previous wrap decisions stay under pressure.\n\n",
        "Bullets can start before their content arrives:\n- first item keep",
        "s expanding after later chunks\n- second item includes emoji 🚀 and CJK 漢",
        "字 across chunk boundaries\n\nIndented columns: alpha    be",
        "ta    gamma\nTrailing text lands in small fragments to expose unstable row endings.\n",
    ],
    &[
        "export as",
        "ync function buildSurfaceRepo",
        "rt<TRecord extends Record<string, string>>(chunks: string[]) {\n",
        "  const longIdentifier = \"LongTokenWithoutNatural",
        "Breaks_1234567890\"\n",
        "  /* block comments can also arrive in pie",
        "ces while highlighting is still pending */\n",
        "  return chunks\n    .map((chunk, index) => `${index}:${chunk.trim()}-${longId",
        "entifier}`)\n    .join(\"\\n\")\n}\n",
    ],
    &[
        "# Split Footer Ma",
        "rkdown Edge Cases\n\nParag",
        "raph with **bo",
        "ld**, `inline c",
        "ode`, emoji 🚀, CJK 漢",
        "字, and a [li",
        "nk](https://example.com/very/long/path) that arrives in pieces.\n\n",
        "| Key | Statu",
        "s | Notes |\n| --- | --- | --- |\n| text | partial | inline `LongTokenWithoutNatural",
        "Breaks_1234567890` grows |\n| code | async | escaped pipe A\\|B stays in one cell |\n",
        "| markdown | streaming | delimiter row and data rows arrived separately |\n\n| 甲 | 乙 | 丙 |\n| --- | --- | --- |\n| 漢 | 字 | 表 |\n",
        "| 流 | 式 | 測 |\n| 邊 | 界 | 行 |\n\n| 😀 | 🚀 | 🧪 |\n| --- | --- | --- |\n| 🎯 | ✨ | 📦 |\n",
        "| 🌊 | 🔥 | 🪄 |\n\n> Quote starts here and the rest of the block arrives",
        " in the next chunk. Unicode repeats: 🚀 漢字.\n\n```ts\nconst rows = [\"text\", \"code\", \"markdown\"]\n",
        ".map((kind, index) => `${index}:${kind}`)\n```\n\n- list item opened",
        " in one chunk\n- second item closes the sample\n",
    ],
];

/// Frame state shared between the example (writer) and the render pass
/// (reader): active pattern, phase seed and image bounds.
#[derive(Default)]
struct FrameState {
    kind: AtomicU32,
    aux: AtomicU32,
    x: AtomicU32,
    y: AtomicU32,
    w: AtomicU32,
    h: AtomicU32,
}

impl FrameState {
    fn bounds(&self) -> (u16, u16, u16, u16) {
        (
            self.x.load(Ordering::Relaxed) as u16,
            self.y.load(Ordering::Relaxed) as u16,
            self.w.load(Ordering::Relaxed) as u16,
            self.h.load(Ordering::Relaxed) as u16,
        )
    }

    fn set_bounds(&self, x: u16, y: u16, w: u16, h: u16) {
        self.x.store(u32::from(x), Ordering::Relaxed);
        self.y.store(u32::from(y), Ordering::Relaxed);
        self.w.store(u32::from(w), Ordering::Relaxed);
        self.h.store(u32::from(h), Ordering::Relaxed);
    }
}

/// Maps normalized coordinates to RGB for the selected procedural pattern,
/// driven by the shared clock.
struct DrivenSource {
    clock: Arc<AtomicU32>,
    kind: u8,
    frame: Arc<FrameState>,
}

impl PixelSource for DrivenSource {
    fn sample(&mut self, u: f32, v: f32) -> (u8, u8, u8) {
        let time = self.clock.load(Ordering::Relaxed) as f32 * 0.001
            + self.frame.aux.load(Ordering::Relaxed) as f32 * 1.7;
        match self.kind {
            0 => gradient_pixel(u, v, time),
            1 => rainbow_pixel(u, v, time * 0.8),
            _ => match self.frame.kind.load(Ordering::Relaxed) {
                0 => gradient_pixel(u, v, time),
                1 => rainbow_pixel(u, v, time * 0.8),
                2 => waves_pixel(u, v, time),
                3 => rings_pixel(u, v, time),
                _ => checker_pixel(u, v, time),
            },
        }
    }
}

/// Delegates to a [`HalfBlockPass`] while refreshing its bounds from the
/// shared frame state before every execution.
struct LiveImagePass {
    inner: HalfBlockPass,
    frame: Arc<FrameState>,
}

impl RenderPass for LiveImagePass {
    fn name(&self) -> &str {
        self.inner.name()
    }

    fn execute(&mut self, buffer: &mut FrameBuffer, ctx: &RenderPassContext) -> PassResult {
        self.inner.set_bounds(self.frame.bounds());
        self.inner.execute(buffer, ctx)
    }

    fn enabled(&self) -> bool {
        self.inner.enabled()
    }

    fn set_enabled(&mut self, enabled: bool) {
        self.inner.set_enabled(enabled);
    }

    fn priority(&self) -> PassPriority {
        self.inner.priority()
    }
}

fn hex(value: &str) -> Color {
    Color::parse(value).unwrap_or_default()
}

/// TS `GradientSource`-style brand-green sweep.
fn gradient_pixel(u: f32, v: f32, t: f32) -> (u8, u8, u8) {
    let wave =
        ((u * 3.0 + t).sin() * 0.5 + 0.5) * 0.5 + ((v * 2.0 - t * 0.6).sin() * 0.5 + 0.5) * 0.5;
    let mix = |a: f32, b: f32| (a + (b - a) * wave) as u8;
    (mix(13.0, 39.0), mix(43.0, 173.0), mix(30.0, 96.0))
}

/// The kit `PlasmaSource` math (classic RGB plasma).
fn rainbow_pixel(u: f32, v: f32, t: f32) -> (u8, u8, u8) {
    let x = u * std::f32::consts::TAU;
    let y = v * std::f32::consts::TAU;
    let value = (x * 1.5 + t).sin()
        + (y * 2.0 - t * 0.7).sin()
        + ((x + y) + t * 0.5).sin()
        + ((x * x + y * y).sqrt() * 2.5 - t).sin();
    let value = (value / 4.0 + 1.0) / 2.0;
    let r = ((value * 2.0).sin() * 0.5 + 0.5) * 255.0;
    let g = ((value * 3.0 + 1.3).sin() * 0.5 + 0.5) * 255.0;
    let b = ((value * 4.0 + 2.6).sin() * 0.5 + 0.5) * 255.0;
    (r as u8, g as u8, b as u8)
}

fn waves_pixel(u: f32, v: f32, t: f32) -> (u8, u8, u8) {
    let w1 = (u * 3.0 + t * 0.9).sin() * 0.5 + 0.5;
    let w2 = (v * 4.0 - t * 0.7).sin() * 0.5 + 0.5;
    let w3 = ((u + v) * 2.5 + t * 0.5).sin() * 0.5 + 0.5;
    let value = (w1 + w2 + w3) / 3.0;
    (
        (20.0 + value * 60.0) as u8,
        (60.0 + value * 140.0) as u8,
        (120.0 + value * 135.0) as u8,
    )
}

fn rings_pixel(u: f32, v: f32, t: f32) -> (u8, u8, u8) {
    let dx = u - 0.5;
    let dy = v - 0.5;
    let distance = (dx * dx + dy * dy).sqrt();
    let ring = (distance * 22.0 - t * 1.6).sin() * 0.5 + 0.5;
    let glow = (1.0 - (distance * 2.0).min(1.0)).max(0.0);
    (
        (8.0 + ring * 40.0 + glow * 30.0) as u8,
        (60.0 + ring * 170.0) as u8,
        (45.0 + ring * 90.0 + glow * 40.0) as u8,
    )
}

fn checker_pixel(u: f32, v: f32, t: f32) -> (u8, u8, u8) {
    let cu = (u * 8.0 + t * 0.4).floor() as i32;
    let cv = (v * 8.0 + 1000.0 - t * 0.2).floor() as i32;
    if (cu + cv) % 2 == 0 {
        (86, 130, 180)
    } else {
        (22, 32, 52)
    }
}

/// Heading depth of a markdown line (0 when the line is not a heading).
fn heading_level(line: &str) -> usize {
    let hashes = line.chars().take_while(|char| *char == '#').count();
    if (1..=6).contains(&hashes) && line.as_bytes().get(hashes) == Some(&b' ') {
        hashes
    } else {
        0
    }
}

/// Renders inline runs, dimming `backtick` segments.
fn inline_code(text: &str) -> String {
    let mut spans = Vec::new();
    for (index, part) in text.split('`').enumerate() {
        if part.is_empty() {
            continue;
        }
        if index % 2 == 1 {
            spans.push(Span::new(part).dim());
        } else {
            spans.push(Span::new(part));
        }
    }
    if spans.is_empty() {
        spans.push(Span::new(text));
    }
    encode_spans(&spans)
}

/// Basic markdown line styling for the markdown pane.
fn markdown_row(line: &str) -> String {
    if heading_level(line) > 0 {
        return encode_spans(&[Span::new(line).fg(hex("#00FF88")).bold()]);
    }
    if line.starts_with("- ") || line.starts_with("* ") {
        let (marker, tail) = line.split_at(2);
        return encode_spans(&[
            Span::new(marker).fg(hex("#79C0FF")),
            Span::new(inline_code(tail)),
        ]);
    }
    if line.starts_with('>') {
        return encode_spans(&[Span::new(line).italic().fg(hex("#8BA6CD"))]);
    }
    inline_code(line)
}

/// Highlights a full code snippet and maps every segment to SGR spans.
fn code_rows(code: &str) -> Vec<String> {
    let highlighted = global_highlighter()
        .lock()
        .ok()
        .and_then(|mut highlighter| highlighter.highlight(code, "typescript"));
    match highlighted {
        Some(lines) => lines
            .iter()
            .map(|line| {
                let spans: Vec<Span> = line
                    .segments
                    .iter()
                    .map(|segment| {
                        let mut span = Span::new(segment.text.clone());
                        if let Some(fg) = segment.style.fg {
                            span = span.fg(fg);
                        }
                        if segment.style.bold == Some(true) {
                            span = span.bold();
                        }
                        if segment.style.italic == Some(true) {
                            span = span.italic();
                        }
                        if segment.style.dim == Some(true) {
                            span = span.dim();
                        }
                        if segment.style.underline == Some(true) {
                            span = span.underline();
                        }
                        span
                    })
                    .collect();
                encode_spans(&spans)
            })
            .collect(),
        None => code
            .lines()
            .map(|line| encode_spans(&[Span::new(line)]))
            .collect(),
    }
}

/// Styled scrollback rows for one scenario's accumulated content.
fn run_rows(scenario: usize, content: &str) -> Vec<String> {
    match scenario {
        0 => content
            .lines()
            .map(|line| encode_spans(&[Span::new(line).fg(hex("#F4F8FF"))]))
            .collect(),
        1 => code_rows(content),
        _ => content.lines().map(markdown_row).collect(),
    }
}

/// One side-by-side streaming pane: a scrollback plus its looping run state.
struct StreamPane {
    scroll: ScrollBox,
    scenario: usize,
    content: String,
    chunk_index: usize,
    done: bool,
    restart_at: Option<Instant>,
}

impl StreamPane {
    fn step(&mut self, app: &mut App) {
        if self.done {
            return;
        }
        let total = SCENARIO_CHUNKS[self.scenario].len();
        let chunk = SCENARIO_CHUNKS[self.scenario][self.chunk_index];
        self.content.push_str(chunk);
        self.chunk_index += 1;
        if self.chunk_index >= total {
            self.done = true;
            self.restart_at = Some(Instant::now() + PANE_RESTART_DELAY);
        }
        self.redraw(app);
    }

    fn replay(&mut self, app: &mut App) {
        self.content.clear();
        self.chunk_index = 0;
        self.done = false;
        self.restart_at = None;
        self.redraw(app);
    }

    fn redraw(&mut self, app: &mut App) {
        let rows = run_rows(self.scenario, &self.content);
        self.scroll.clear(app);
        for row in rows {
            self.scroll.add_row(app, row);
        }
    }
}

/// Split Footer Image example - Rust port of the vanilla-ts
/// `splitFooterImage.example.ts` module.
#[derive(Default)]
pub struct SplitFooterImageExample {
    root: Option<NodeId>,
    image_container: Option<NodeId>,
    info_text: Option<NodeId>,
    status_text: Option<NodeId>,
    panes: Vec<StreamPane>,
    frame: Option<Arc<FrameState>>,
    clock: Option<Arc<AtomicU32>>,
    pass_registered: bool,
    pattern: usize,
    seed: u32,
    next_step: Option<Instant>,
    shown_dims: (u16, u16),
}

/// Factory used by the launcher and the standalone binary.
pub fn create() -> Box<dyn ExampleApp> {
    Box::new(SplitFooterImageExample::default())
}

impl SplitFooterImageExample {
    fn select_pattern(&mut self, app: &mut App, pattern: usize) {
        self.pattern = pattern % PATTERN_NAMES.len();
        if let Some(frame) = &self.frame {
            frame.kind.store(self.pattern as u32, Ordering::Relaxed);
        }
        self.update_labels(app);
    }

    fn cycle_pattern(&mut self, app: &mut App, delta: i32) {
        let count = PATTERN_NAMES.len() as i32;
        let next = (self.pattern as i32 + delta).rem_euclid(count) as usize;
        self.select_pattern(app, next);
    }

    fn reseed(&mut self, app: &mut App) {
        self.seed = self.seed.wrapping_add(1);
        if let Some(frame) = &self.frame {
            frame.aux.store(self.seed, Ordering::Relaxed);
        }
        self.update_labels(app);
    }

    /// TS `updateLabels` — pattern name/dimensions and the key hints.
    fn update_labels(&mut self, app: &mut App) {
        let (Some(info_text), Some(status_text)) = (self.info_text, self.status_text) else {
            return;
        };
        let dims = self.frame.as_ref().map_or((0, 0), |frame| {
            let (.., w, h) = frame.bounds();
            (w, h)
        });
        self.shown_dims = dims;
        let info = encode_spans(&[
            Span::new(PATTERN_NAMES[self.pattern]).fg(hex("#66D9EF")),
            Span::new(format!("  {}×{}", dims.0, dims.1)).fg(hex("#A8C0E4")),
        ]);
        set_text(app, info_text, info);
        let status = encode_spans(&[
            Span::new(format!("{} / {}", self.pattern + 1, PATTERN_NAMES.len())).fg(hex("#8BA6CD")),
            Span::new("  N=next  P=prev  R=reload").dim(),
        ]);
        set_text(app, status_text, status);
    }
}

impl ExampleApp for SplitFooterImageExample {
    fn run(&mut self, app: &mut App) {
        if self.root.is_some() {
            self.destroy(app);
        }

        app.set_background_color(hex("#0B1220"));

        self.pattern = 0;
        self.seed = 0;
        self.shown_dims = (0, 0);
        self.next_step = Some(Instant::now() + Duration::from_millis(PANE_INTERVAL_MS));
        if self.frame.is_none() {
            self.frame = Some(Arc::new(FrameState::default()));
        }
        if self.clock.is_none() {
            self.clock = Some(Arc::new(AtomicU32::new(0)));
        }

        let root = create_panel(
            app,
            app.root(),
            PanelOpts::new()
                .id("sfi-screen")
                .direction(FlexDirection::Column)
                .width(pct(100.0))
                .height(pct(100.0))
                .background(hex("#0B1220")),
        );

        let _header = create_panel(
            app,
            root,
            PanelOpts {
                direction: Some(FlexDirection::Row),
                align: Some(AlignItems::Center),
                ..PanelOpts::new()
                    .id("sfi-header")
                    .height(px(HEADER_HEIGHT))
                    .shrink(0.0)
                    .background(hex("#101A2D"))
                    .border(
                        BorderOpts::new(hex("#56B4D3"))
                            .style(BorderStyle::Solid)
                            .title(" Split Footer — Image Demo ")
                            .title_align(TextAlign::Center),
                    )
            },
        );

        let body = create_panel(
            app,
            root,
            PanelOpts::new()
                .id("sfi-body")
                .direction(FlexDirection::Row)
                .grow(1.0),
        );

        let content_panel = create_panel(
            app,
            body,
            PanelOpts::new()
                .id("sfi-content-panel")
                .direction(FlexDirection::Column)
                .grow(1.0)
                .shrink(1.0)
                .padding(2)
                .gap(1)
                .overflow(Overflow::Hidden),
        );

        let panes_row = create_panel(
            app,
            content_panel,
            PanelOpts::new()
                .id("sfi-panes")
                .direction(FlexDirection::Row)
                .grow(1.0)
                .shrink(1.0)
                .gap(1)
                .overflow(Overflow::Hidden),
        );

        let pane_ids = ["sfi-text-pane", "sfi-code-pane", "sfi-md-pane"];
        let pane_titles = [" text ", " code ", " markdown "];
        let mut panes = Vec::new();
        for scenario in 0..3 {
            let scroll = ScrollBox::new(
                app,
                panes_row,
                ScrollBoxOpts {
                    id: pane_ids[scenario],
                    border: Some(
                        BorderOpts::new(hex("#3B5B82"))
                            .style(BorderStyle::Dotted)
                            .title(pane_titles[scenario])
                            .title_align(TextAlign::Center),
                    ),
                    grow: 1.0,
                    ..ScrollBoxOpts::default()
                },
            );
            panes.push(StreamPane {
                scroll,
                scenario,
                content: String::new(),
                chunk_index: 0,
                done: false,
                restart_at: None,
            });
        }
        self.panes = panes;

        let info_text = create_text(
            app,
            content_panel,
            &TextOpts {
                fg: Some(hex("#D7E5FA")),
                flex_shrink: Some(0.0),
                ..TextOpts::default()
            },
        );
        let status_text = create_text(
            app,
            content_panel,
            &TextOpts {
                fg: Some(hex("#8BA6CD")),
                flex_shrink: Some(0.0),
                ..TextOpts::default()
            },
        );

        let image_container = create_panel(
            app,
            body,
            PanelOpts::new()
                .id("sfi-image-container")
                .direction(FlexDirection::Column)
                .width(px(IMAGE_PANEL_WIDTH))
                .grow(0.0)
                .shrink(0.0)
                .padding(1)
                .background(hex("#0D1830"))
                .overflow(Overflow::Hidden)
                .border(
                    BorderOpts::new(hex("#56B4D3"))
                        .style(BorderStyle::Dotted)
                        .title(" Image ")
                        .title_align(TextAlign::Center),
                ),
        );

        let footer = create_panel(
            app,
            root,
            PanelOpts {
                direction: Some(FlexDirection::Row),
                justify: Some(JustifyContent::Center),
                align: Some(AlignItems::Center),
                ..PanelOpts::new()
                    .id("sfi-footer")
                    .height(px(FOOTER_HEIGHT))
                    .shrink(0.0)
                    .background(hex("#101A2D"))
                    .border(BorderOpts::new(hex("#3B5B82")).style(BorderStyle::Solid))
            },
        );

        let _footer_text = create_text(
            app,
            footer,
            &TextOpts {
                content: encode_spans(&[
                    Span::new("N / →").dim(),
                    Span::new(" next image  "),
                    Span::new("P / ←").dim(),
                    Span::new(" prev  "),
                    Span::new("R").dim(),
                    Span::new(" reload  "),
                    Span::new("Ctrl+C").dim(),
                    Span::new(" exit"),
                ]),
                fg: Some(hex("#8BA6CD")),
                ..TextOpts::default()
            },
        );

        if let (Some(frame), Some(clock)) = (&self.frame, &self.clock)
            && !self.pass_registered
        {
            frame.kind.store(0, Ordering::Relaxed);
            frame.aux.store(0, Ordering::Relaxed);
            let source = DrivenSource {
                clock: Arc::clone(clock),
                kind: KIND_PATTERNS,
                frame: Arc::clone(frame),
            };
            let inner = HalfBlockPass::new("sfi-image", (0, 0, 0, 0), Box::new(source));
            app.add_render_pass(Box::new(LiveImagePass {
                inner,
                frame: Arc::clone(frame),
            }));
            self.pass_registered = true;
        }

        self.root = Some(root);
        self.image_container = Some(image_container);
        self.info_text = Some(info_text);
        self.status_text = Some(status_text);

        self.update_labels(app);
    }

    fn destroy(&mut self, app: &mut App) {
        if let Some(root) = self.root.take() {
            app.engine().remove_node(root);
        }
        self.panes.clear();
        self.image_container = None;
        self.info_text = None;
        self.status_text = None;
        self.next_step = None;
        self.shown_dims = (0, 0);
        if let Some(frame) = &self.frame {
            frame.set_bounds(0, 0, 0, 0);
        }
    }

    fn on_key(&mut self, app: &mut App, key: KeyEvent) -> bool {
        if is_ctrl_c(&key) {
            app.quit();
            return true;
        }
        if self.root.is_none() {
            return false;
        }
        match key.key {
            Key::Character('n') | Key::Character('N') | Key::ArrowRight => {
                self.cycle_pattern(app, 1);
                true
            }
            Key::Character('p') | Key::Character('P') | Key::ArrowLeft => {
                self.cycle_pattern(app, -1);
                true
            }
            Key::Character('r') | Key::Character('R') => {
                self.reseed(app);
                true
            }
            _ => false,
        }
    }

    fn on_tick(&mut self, app: &mut App) {
        let Some(frame) = self.frame.clone() else {
            return;
        };
        if let Some(container) = self.image_container
            && let Some(layout) = app.absolute_layout_of(container)
        {
            frame.set_bounds(
                layout.x.saturating_add(2),
                layout.y.saturating_add(2),
                layout.width.saturating_sub(4),
                layout.height.saturating_sub(4),
            );
        }
        if let Some(clock) = &self.clock {
            clock.store(
                u32::try_from(app.elapsed().as_millis()).unwrap_or(u32::MAX),
                Ordering::Relaxed,
            );
        }

        for pane in &mut self.panes {
            if let Some(layout) = app.layout_of(pane.scroll.node()) {
                pane.scroll
                    .set_visible_rows(app, usize::from(layout.content_height).max(1));
            }
        }

        let now = Instant::now();
        if self.next_step.is_none_or(|deadline| now >= deadline) {
            for pane in &mut self.panes {
                if pane.done {
                    if pane.restart_at.is_some_and(|at| now >= at) {
                        pane.replay(app);
                    }
                } else {
                    pane.step(app);
                }
            }
            self.next_step = Some(now + Duration::from_millis(PANE_INTERVAL_MS));
        }

        let dims = {
            let (.., w, h) = frame.bounds();
            (w, h)
        };
        if dims != self.shown_dims {
            self.update_labels(app);
        }

        app.request_render();
    }
}
