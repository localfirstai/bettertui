//! Split Footer Plasma Image demo — Rust port of
//! `splitFooterPlasmaImage.example.ts`.
//!
//! Split-footer surface (10-row engine footer) with the three streaming
//! scenarios — text, code, markdown — flowing side-by-side in
//! stick-to-bottom scroll panes next to a live half-block plasma image whose
//! base hue follows the active scenario (text 185°, code 38°, markdown 270°)
//! and whose bottom row carries a streaming progress bar.
//!
//! Deviations from the TS source: the PNG-free engine build paints the plasma
//! through a `HalfBlockPass` driven by an [`Arc<AtomicU32>`] clock instead of
//! a `FrameBuffer` draw callback (the pass bounds are tracked from
//! `app.layout_of` every tick through shared atomic state, because the app
//! host exposes only `add_render_pass`), the `Code`/`Markdown`/`TextTable`
//! widgets are rebuilt on engine primitives (tree-sitter highlighting mapped
//! to SGR spans, basic markdown rules, a styled multi-line status block), and
//! the per-side border on the image box becomes a full dotted border.

use std::sync::Arc;
use std::sync::atomic::{AtomicU32, Ordering};
use std::time::{Duration, Instant};

use crate::app::{App, KeyEvent, is_ctrl_c};
use crate::types::ExampleApp;
use crate::widgets::prelude::*;

use bettertui_engine::event_bus::Key;
use bettertui_engine::framebuffer::FrameBuffer;
use bettertui_engine::protocol::ScreenMode;
use bettertui_engine::render::{PassPriority, PassResult, RenderPass, RenderPassContext};
use bettertui_engine::syntax::global_highlighter;
use bettertui_engine::taffy::FlexDirection;
use bettertui_engine::text::TextAlign;
use bettertui_engine::tree::{BorderStyle, Color, NodeId, Overflow};

/// Rows reserved for the engine footer (TS `FOOTER_HEIGHT`).
const FOOTER_HEIGHT: u16 = 10;

/// TS streaming cadence and its bounds (milliseconds).
const DEFAULT_INTERVAL_MS: u64 = 180;
const MIN_INTERVAL_MS: u64 = 60;
const MAX_INTERVAL_MS: u64 = 1000;
const INTERVAL_STEP_MS: u64 = 40;

/// Pause before auto-advancing to the next scenario once every pane is done.
const SCENARIO_ADVANCE_DELAY: Duration = Duration::from_millis(1200);

/// `PixelSource` family: hue-shifted TS plasma with a progress bar.
const KIND_PLASMA: u8 = 1;

const SCENARIO_TITLES: [&str; 3] = ["text", "code", "markdown"];
const SCENARIO_PREFIXES: [&str; 3] = ["text> ", "code> ", "md> "];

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
/// (reader): scenario selector, streaming progress and image bounds.
#[derive(Default)]
struct FrameState {
    aux: AtomicU32,
    progress_permille: AtomicU32,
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

/// Maps normalized coordinates to plasma RGB, driven by the shared clock.
struct DrivenSource {
    clock: Arc<AtomicU32>,
    kind: u8,
    frame: Arc<FrameState>,
}

impl PixelSource for DrivenSource {
    fn sample(&mut self, u: f32, v: f32) -> (u8, u8, u8) {
        let time = self.clock.load(Ordering::Relaxed) as f32 * 0.001;
        if self.kind == KIND_PLASMA && v >= 0.96 {
            let progress = self.frame.progress_permille.load(Ordering::Relaxed) as f32 / 1000.0;
            return if u < progress.clamp(0.0, 1.0) {
                (255, 255, 255)
            } else {
                (60, 70, 90)
            };
        }
        let base_hue = match self.frame.aux.load(Ordering::Relaxed) {
            0 => 185.0,
            1 => 38.0,
            _ => 270.0,
        };
        hsl_plasma_pixel(u, v, time, base_hue)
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

/// TS `hslToRgba` reduced to RGB.
fn hsl_to_rgb(h: f32, s: f32, l: f32) -> (u8, u8, u8) {
    let hue = h.rem_euclid(360.0);
    let c = (1.0 - (2.0 * l - 1.0).abs()) * s;
    let x = c * (1.0 - ((hue / 60.0) % 2.0 - 1.0).abs());
    let m = l - c / 2.0;
    let (r, g, b) = if hue < 60.0 {
        (c, x, 0.0)
    } else if hue < 120.0 {
        (x, c, 0.0)
    } else if hue < 180.0 {
        (0.0, c, x)
    } else if hue < 240.0 {
        (0.0, x, c)
    } else if hue < 300.0 {
        (x, 0.0, c)
    } else {
        (c, 0.0, x)
    };
    (
        ((r + m) * 255.0).round() as u8,
        ((g + m) * 255.0).round() as u8,
        ((b + m) * 255.0).round() as u8,
    )
}

/// TS `plasmaPixel` — hue-shifted plasma for the active scenario.
fn hsl_plasma_pixel(u: f32, v: f32, t: f32, base_hue: f32) -> (u8, u8, u8) {
    let nx = u * std::f32::consts::TAU;
    let ny = v * std::f32::consts::TAU;
    let value = (nx * 2.0 + t).sin()
        + (ny * 3.0 + t * 0.7).sin()
        + ((nx + ny) * 1.5 + t * 1.2).sin()
        + (((nx - std::f32::consts::PI).powi(2) + (ny - std::f32::consts::PI).powi(2)).sqrt()
            * 2.0
            - t * 1.5)
            .sin();
    let norm = value / 4.0 + 0.5;
    hsl_to_rgb(base_hue + norm * 55.0, 0.82, 0.22 + norm * 0.45)
}

fn accent_color(scenario: usize) -> Color {
    match scenario {
        0 => hex("#66D9EF"),
        1 => hex("#FFD580"),
        _ => hex("#C7A6FF"),
    }
}

/// Heading depth of a markdown line (0 when the line is not a heading).
#[allow(dead_code)]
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

/// One footer status row: padded label, colon, coloured value.
fn status_row(label: &str, value: &str, value_color: Color) -> Vec<Span> {
    vec![
        Span::new(format!("{:<6}", label.to_uppercase()))
            .fg(hex("#8BA6CD"))
            .bold(),
        Span::new(":").fg(hex("#3B5B82")),
        Span::new(format!(" {value}")).fg(value_color),
    ]
}

/// One side-by-side streaming pane: a scrollback plus its run state.
struct StreamPane {
    scroll: ScrollBox,
    scenario: usize,
    content: String,
    chunk_index: usize,
    done: bool,
}

impl StreamPane {
    fn step(&mut self, app: &mut App) -> bool {
        if self.done {
            return false;
        }
        let total = SCENARIO_CHUNKS[self.scenario].len();
        let chunk = SCENARIO_CHUNKS[self.scenario][self.chunk_index];
        self.content.push_str(chunk);
        self.chunk_index += 1;
        if self.chunk_index >= total {
            self.done = true;
        }
        self.redraw(app, false);
        true
    }

    fn replay(&mut self, app: &mut App, prefix: bool) {
        self.content.clear();
        self.chunk_index = 0;
        self.done = false;
        self.redraw(app, prefix);
    }

    fn redraw(&mut self, app: &mut App, prefix: bool) {
        let rows = run_rows(self.scenario, &self.content);
        self.scroll.clear(app);
        if prefix {
            self.scroll.add_row(
                app,
                encode_spans(&[
                    Span::new(SCENARIO_PREFIXES[self.scenario]).fg(accent_color(self.scenario))
                ]),
            );
        }
        for row in rows {
            self.scroll.add_row(app, row);
        }
    }

    fn rows_committed(&self) -> usize {
        if self.scenario == 1 {
            self.content.matches('\n').count() + 1
        } else {
            self.content.lines().count()
        }
    }
}

/// Split Footer Plasma Image example - Rust port of the vanilla-ts
/// `splitFooterPlasmaImage.example.ts` module.
#[derive(Default)]
pub struct SplitFooterPlasmaImageExample {
    root: Option<NodeId>,
    image_box: Option<NodeId>,
    status: Option<NodeId>,
    panes: Vec<StreamPane>,
    frame: Option<Arc<FrameState>>,
    clock: Option<Arc<AtomicU32>>,
    pass_registered: bool,
    scenario: usize,
    inline_prefix: bool,
    auto: bool,
    interval_ms: u64,
    next_step: Option<Instant>,
    all_done_at: Option<Instant>,
}

/// Factory used by the launcher and the standalone binary.
pub fn create() -> Box<dyn ExampleApp> {
    Box::new(SplitFooterPlasmaImageExample::default())
}

impl SplitFooterPlasmaImageExample {
    fn total_chunks(&self) -> usize {
        SCENARIO_CHUNKS.iter().map(|chunks| chunks.len()).sum()
    }

    fn done_chunks(&self) -> usize {
        self.panes.iter().map(|pane| pane.chunk_index).sum()
    }

    fn replay_all(&mut self, app: &mut App) {
        for pane in &mut self.panes {
            pane.replay(app, self.inline_prefix);
        }
        self.all_done_at = None;
        self.next_step = Some(Instant::now() + Duration::from_millis(self.interval_ms));
        self.refresh_status(app);
    }

    fn status_content(&self) -> String {
        let total = self.total_chunks();
        let done = self.done_chunks();
        let all_done = self.panes.iter().all(|pane| pane.done);
        let run_value = format!(
            "{}/{} {}",
            done,
            total,
            if all_done { "done" } else { "streaming" }
        );
        let rows: usize = self.panes.iter().map(|pane| pane.rows_committed()).sum();
        let auto_value = if self.auto {
            format!("{}ms", self.interval_ms)
        } else {
            "paused".to_string()
        };

        let table = [
            status_row(
                "mode",
                SCENARIO_TITLES[self.scenario],
                accent_color(self.scenario),
            ),
            status_row("auto", &auto_value, hex("#D7E5FA")),
            status_row("run", &run_value, hex("#A8C0E4")),
            status_row("commit", &format!("{rows} rows"), hex("#A8C0E4")),
            status_row(
                "keys",
                "T=text | C=code | M=md | R=replay | A=auto | P=prefix | ±=speed | ESC=exit",
                hex("#8BA6CD"),
            ),
        ];

        let mut spans = Vec::new();
        for (index, row) in table.iter().enumerate() {
            if index > 0 {
                spans.push(Span::new("\n"));
            }
            spans.extend(row.iter().cloned());
        }
        encode_spans(&spans)
    }

    fn refresh_status(&mut self, app: &mut App) {
        let Some(status) = self.status else {
            return;
        };
        set_text(app, status, self.status_content());
    }

    fn toggle_auto(&mut self, app: &mut App) {
        self.auto = !self.auto;
        if self.auto {
            self.next_step = Some(Instant::now() + Duration::from_millis(self.interval_ms));
        } else {
            self.next_step = None;
        }
        self.refresh_status(app);
    }

    fn toggle_prefix(&mut self, app: &mut App) {
        self.inline_prefix = !self.inline_prefix;
        self.replay_all(app);
    }

    fn adjust_interval(&mut self, app: &mut App, delta: i64) {
        let next = (self.interval_ms as i64 + delta)
            .clamp(MIN_INTERVAL_MS as i64, MAX_INTERVAL_MS as i64) as u64;
        if next != self.interval_ms {
            self.interval_ms = next;
            if self.auto {
                self.next_step = Some(Instant::now() + Duration::from_millis(next));
            }
            self.refresh_status(app);
        }
    }
}

impl ExampleApp for SplitFooterPlasmaImageExample {
    fn run(&mut self, app: &mut App) {
        if self.root.is_some() {
            self.destroy(app);
        }

        app.set_screen_mode(ScreenMode::SplitFooter {
            height: FOOTER_HEIGHT,
        });
        app.set_background_color(hex("#0B1220"));

        self.scenario = 2;
        self.inline_prefix = false;
        self.auto = true;
        self.interval_ms = DEFAULT_INTERVAL_MS;
        self.next_step = Some(Instant::now() + Duration::from_millis(DEFAULT_INTERVAL_MS));
        self.all_done_at = None;
        if self.frame.is_none() {
            self.frame = Some(Arc::new(FrameState::default()));
        }
        if self.clock.is_none() {
            self.clock = Some(Arc::new(AtomicU32::new(0)));
        }

        let shell = create_panel(
            app,
            app.root(),
            PanelOpts::new()
                .id("sfpi-shell")
                .direction(FlexDirection::Column)
                .width(pct(100.0))
                .height(pct(100.0))
                .padding(1)
                .background(hex("#101A2D")),
        );

        let _title = create_text(
            app,
            shell,
            &TextOpts::new("▌ Split Footer Streaming  ·  Live Plasma Image")
                .fg(hex("#F4F8FF"))
                .height(1)
                .shrink(0.0),
        );

        let main_row = create_panel(
            app,
            shell,
            PanelOpts::new()
                .id("sfpi-main-row")
                .direction(FlexDirection::Row)
                .grow(1.0)
                .gap(1)
                .overflow(Overflow::Hidden),
        );

        let pane_ids = ["sfpi-text-pane", "sfpi-code-pane", "sfpi-md-pane"];
        let pane_titles = [" text ", " code ", " markdown "];
        let mut panes = Vec::new();
        for scenario in 0..3 {
            let scroll = ScrollBox::new(
                app,
                main_row,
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
            });
        }
        self.panes = panes;

        let img_w = u16::max((f32::from(app.width()) * 0.36) as u16, 12);
        let image_box = create_panel(
            app,
            main_row,
            PanelOpts::new()
                .id("sfpi-image-box")
                .direction(FlexDirection::Column)
                .width(px(img_w))
                .grow(0.0)
                .shrink(0.0)
                .padding(1)
                .border(BorderOpts::new(hex("#3B5B82")).style(BorderStyle::Dotted)),
        );

        let status = create_text(
            app,
            shell,
            &TextOpts {
                fg: Some(hex("#A8C0E4")),
                height: Some(5),
                flex_shrink: Some(0.0),
                ..TextOpts::default()
            },
        );

        if let (Some(frame), Some(clock)) = (&self.frame, &self.clock)
            && !self.pass_registered
        {
            let source = DrivenSource {
                clock: Arc::clone(clock),
                kind: KIND_PLASMA,
                frame: Arc::clone(frame),
            };
            let inner = HalfBlockPass::new("sfpi-plasma", (0, 0, 0, 0), Box::new(source));
            app.add_render_pass(Box::new(LiveImagePass {
                inner,
                frame: Arc::clone(frame),
            }));
            self.pass_registered = true;
        }

        self.root = Some(shell);
        self.image_box = Some(image_box);
        self.status = Some(status);

        self.replay_all(app);
    }

    fn destroy(&mut self, app: &mut App) {
        if let Some(root) = self.root.take() {
            app.engine().remove_node(root);
        }
        self.panes.clear();
        self.image_box = None;
        self.status = None;
        self.next_step = None;
        self.all_done_at = None;
        if let Some(frame) = &self.frame {
            frame.set_bounds(0, 0, 0, 0);
        }
        app.set_screen_mode(ScreenMode::AlternateScreen);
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
            Key::Character('t') | Key::Character('T') => {
                self.scenario = 0;
                self.replay_all(app);
                true
            }
            Key::Character('c') | Key::Character('C') => {
                self.scenario = 1;
                self.replay_all(app);
                true
            }
            Key::Character('m') | Key::Character('M') => {
                self.scenario = 2;
                self.replay_all(app);
                true
            }
            Key::Character('r') | Key::Character('R') => {
                self.replay_all(app);
                true
            }
            Key::Character('a') | Key::Character('A') => {
                self.toggle_auto(app);
                true
            }
            Key::Character('p') | Key::Character('P') => {
                self.toggle_prefix(app);
                true
            }
            Key::Character('=') | Key::Character('+') => {
                self.adjust_interval(app, -(INTERVAL_STEP_MS as i64));
                true
            }
            Key::Character('-') | Key::Character('_') => {
                self.adjust_interval(app, INTERVAL_STEP_MS as i64);
                true
            }
            _ => false,
        }
    }

    fn on_tick(&mut self, app: &mut App) {
        let Some(frame) = self.frame.clone() else {
            return;
        };
        if let Some(image_box) = self.image_box
            && let Some(layout) = app.absolute_layout_of(image_box)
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
        frame.aux.store(self.scenario as u32, Ordering::Relaxed);

        for pane in &mut self.panes {
            if let Some(layout) = app.layout_of(pane.scroll.node()) {
                pane.scroll
                    .set_visible_rows(app, usize::from(layout.content_height).max(1));
            }
        }

        if self.auto {
            let now = Instant::now();
            if self.next_step.is_none_or(|deadline| now >= deadline) {
                let mut stepped = false;
                for pane in &mut self.panes {
                    stepped |= pane.step(app);
                }
                self.next_step = Some(now + Duration::from_millis(self.interval_ms));
                if stepped {
                    self.refresh_status(app);
                }
            }
        }

        if self.panes.iter().all(|pane| pane.done) {
            match self.all_done_at {
                None => self.all_done_at = Some(Instant::now()),
                Some(at) if at.elapsed() >= SCENARIO_ADVANCE_DELAY => {
                    self.scenario = (self.scenario + 1) % 3;
                    self.replay_all(app);
                }
                Some(_) => {}
            }
        } else {
            self.all_done_at = None;
        }

        let total = self.total_chunks().max(1);
        let done = self.done_chunks();
        frame
            .progress_permille
            .store((done.min(total) * 1000 / total) as u32, Ordering::Relaxed);

        app.request_render();
    }
}
