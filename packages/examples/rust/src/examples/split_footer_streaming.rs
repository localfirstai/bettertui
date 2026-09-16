//! Split Footer Surface Streaming demo — Rust port of
//! `splitFooterStreaming.example.ts`.
//!
//! Runs in the engine's split-footer screen mode (10-row footer reserved) and
//! streams the three TS edge-case scenarios — plain text, TypeScript code and
//! markdown — chunk-by-chunk into a single stick-to-bottom scrollback, with a
//! six-row status block (mode/status/stats/about/scene/flow) replacing the TS
//! `TextTable` footer.
//!
//! Deviations from the TS source: the `Code` and `Markdown` widgets are
//! rebuilt on engine primitives (tree-sitter highlighting via the global
//! highlighter mapped to SGR spans, plus basic markdown rules — headings bold
//! green, bullets coloured, inline code dim), and the footer table becomes a
//! styled multi-line text node.

use std::time::{Duration, Instant};

use crate::app::{App, KeyEvent, is_ctrl_c};
use crate::types::ExampleApp;
use crate::widgets::prelude::*;

use bettertui_engine::event_bus::Key;
use bettertui_engine::protocol::ScreenMode;
use bettertui_engine::syntax::global_highlighter;
use bettertui_engine::taffy::FlexDirection;
use bettertui_engine::tree::{Color, NodeId};

/// Rows reserved for the engine footer (TS `FOOTER_HEIGHT`).
const FOOTER_HEIGHT: u16 = 10;

/// TS streaming cadence and its bounds (milliseconds).
const DEFAULT_INTERVAL_MS: u64 = 180;
const MIN_INTERVAL_MS: u64 = 60;
const MAX_INTERVAL_MS: u64 = 1000;
const INTERVAL_STEP_MS: u64 = 40;

const SCENARIO_TITLES: [&str; 3] = ["text", "code", "markdown"];
const SCENARIO_PREFIXES: [&str; 3] = ["text> ", "code> ", "md> "];
const SCENARIO_DESCRIPTIONS: [&str; 3] = [
    "Chunks cut through words, spaces, newlines, long tokens, and repeated padding.",
    "Chunks cut through keywords, identifiers, comments, strings, and punctuation.",
    "Chunks cut through headings, emphasis, table rows, blockquotes, and fenced code.",
];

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

fn hex(value: &str) -> Color {
    Color::parse(value).unwrap_or_default()
}

/// TS `getScenarioAccent`.
fn accent_color(scenario: usize) -> Color {
    match scenario {
        0 => hex("#66D9EF"),
        1 => hex("#FFD580"),
        _ => hex("#C7A6FF"),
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

/// Basic markdown line styling: headings bold green, bullets coloured,
/// quotes italic, inline code dim.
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

/// One streaming run over a scenario's chunks.
struct StreamRun {
    scenario: usize,
    content: String,
    chunk_index: usize,
    done: bool,
}

impl StreamRun {
    fn new(scenario: usize) -> Self {
        Self {
            scenario,
            content: String::new(),
            chunk_index: 0,
            done: false,
        }
    }
}

/// Split Footer Streaming example - Rust port of the vanilla-ts
/// `splitFooterStreaming.example.ts` module.
#[derive(Default)]
pub struct SplitFooterStreamingExample {
    root: Option<NodeId>,
    scroll: Option<ScrollBox>,
    status: Option<NodeId>,
    run: Option<StreamRun>,
    scenario: usize,
    inline_prefix: bool,
    auto: bool,
    interval_ms: u64,
    next_step: Option<Instant>,
    last_status: String,
}

/// Factory used by the launcher and the standalone binary.
pub fn create() -> Box<dyn ExampleApp> {
    Box::new(SplitFooterStreamingExample::default())
}

impl SplitFooterStreamingExample {
    fn replay(&mut self, app: &mut App, reason: String) {
        self.last_status = reason;
        self.run = Some(StreamRun::new(self.scenario));
        let Some(scroll) = &mut self.scroll else {
            return;
        };
        scroll.clear(app);
        if self.inline_prefix {
            scroll.add_row(
                app,
                encode_spans(&[
                    Span::new(SCENARIO_PREFIXES[self.scenario]).fg(accent_color(self.scenario))
                ]),
            );
        }
        self.step(app);
    }

    fn step(&mut self, app: &mut App) {
        let facts = {
            let Some(run) = &mut self.run else {
                return;
            };
            if run.done {
                return;
            }
            let total = SCENARIO_CHUNKS[run.scenario].len();
            let chunk = SCENARIO_CHUNKS[run.scenario][run.chunk_index];
            run.content.push_str(chunk);
            run.chunk_index += 1;
            let final_chunk = run.chunk_index >= total;
            run.done = final_chunk;
            (run.scenario, run.chunk_index, total, final_chunk)
        };
        let (scenario, chunk_index, total, final_chunk) = facts;
        self.last_status = if final_chunk {
            format!(
                "{scenario_title} sample finished. Press R to replay.",
                scenario_title = SCENARIO_TITLES[scenario]
            )
        } else {
            format!(
                "{scenario_title} chunk {chunk_index}/{total} committed.",
                scenario_title = SCENARIO_TITLES[scenario]
            )
        };
        self.redraw(app);
        self.refresh_status(app);
    }

    fn redraw(&mut self, app: &mut App) {
        let rows = match &self.run {
            Some(run) => run_rows(run.scenario, &run.content),
            None => Vec::new(),
        };
        let Some(scroll) = &mut self.scroll else {
            return;
        };
        scroll.clear(app);
        if self.inline_prefix {
            scroll.add_row(
                app,
                encode_spans(&[
                    Span::new(SCENARIO_PREFIXES[self.scenario]).fg(accent_color(self.scenario))
                ]),
            );
        }
        for row in rows {
            scroll.add_row(app, row);
        }
    }

    fn committed_label(&self) -> String {
        let Some(run) = &self.run else {
            return "0 rows committed".to_string();
        };
        if run.scenario == 2 {
            let headings = run
                .content
                .lines()
                .filter(|line| heading_level(line) > 0)
                .count();
            let paragraphs = run.content.matches("\n\n").count() + 1;
            let target = headings + paragraphs;
            let shown = if run.done {
                target
            } else {
                target.saturating_sub(1)
            };
            format!("{shown} blocks committed")
        } else if run.scenario == 1 {
            format!("{} rows committed", run.content.matches('\n').count() + 1)
        } else {
            format!("{} rows committed", run.content.lines().count())
        }
    }

    fn status_content(&self) -> String {
        let run_state = match &self.run {
            None => "idle".to_string(),
            Some(run) => {
                let total = SCENARIO_CHUNKS[run.scenario].len();
                if run.done {
                    format!("done {}/{}", run.chunk_index, total)
                } else {
                    format!("chunk {}/{}", run.chunk_index, total)
                }
            }
        };
        let bytes = self.run.as_ref().map_or(0, |run| run.content.len());
        let auto_value = if self.auto {
            format!("{}ms", self.interval_ms)
        } else {
            "off".to_string()
        };
        let start_value = if self.inline_prefix {
            "inline-prefix"
        } else {
            "newline"
        };
        let mode_value = format!(
            "{} · start {} · auto {} · {}",
            SCENARIO_TITLES[self.scenario], start_value, auto_value, run_state
        );
        let status_color = if self.last_status.starts_with("Error:") {
            hex("#FF9B9B")
        } else {
            hex("#D7E5FA")
        };

        let rows = [
            status_row("mode", &mode_value, accent_color(self.scenario)),
            status_row("status", &self.last_status, status_color),
            status_row(
                "stats",
                &format!("{bytes} bytes · {}", self.committed_label()),
                hex("#A8C0E4"),
            ),
            status_row(
                "about",
                SCENARIO_DESCRIPTIONS[self.scenario],
                hex("#A8C0E4"),
            ),
            status_row(
                "scene",
                "1 text · 2 code · 3 markdown · i inline-prefix",
                hex("#8BA6CD"),
            ),
            status_row(
                "flow",
                "r replay · n next · a auto · [ slower · ] faster · resize -> r",
                hex("#8BA6CD"),
            ),
        ];

        let mut spans = Vec::new();
        for (index, row) in rows.iter().enumerate() {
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

    fn set_scenario(&mut self, app: &mut App, scenario: usize) {
        if self.scenario == scenario {
            self.replay(
                app,
                format!("Replaying {} sample.", SCENARIO_TITLES[scenario]),
            );
            return;
        }
        self.scenario = scenario;
        self.replay(
            app,
            format!("Switched to {} sample.", SCENARIO_TITLES[scenario]),
        );
    }

    fn toggle_auto(&mut self, app: &mut App) {
        self.auto = !self.auto;
        if self.auto {
            self.next_step = Some(Instant::now() + Duration::from_millis(self.interval_ms));
        } else {
            self.next_step = None;
        }
        let run_settled = self.run.as_ref().is_none_or(|run| run.done);
        if self.auto && run_settled {
            self.replay(
                app,
                format!("Auto advance enabled at {}ms.", self.interval_ms),
            );
            return;
        }
        self.last_status = if self.auto {
            format!("Auto advance enabled at {}ms.", self.interval_ms)
        } else {
            "Auto advance disabled.".to_string()
        };
        self.refresh_status(app);
    }

    fn adjust_interval(&mut self, app: &mut App, delta: i64) {
        let next = (self.interval_ms as i64 + delta)
            .clamp(MIN_INTERVAL_MS as i64, MAX_INTERVAL_MS as i64) as u64;
        if next == self.interval_ms {
            self.last_status = "Interval already at the limit.".to_string();
            self.refresh_status(app);
            return;
        }
        self.interval_ms = next;
        if self.auto {
            self.next_step = Some(Instant::now() + Duration::from_millis(next));
        }
        self.last_status = format!("Auto advance interval {next}ms.");
        self.refresh_status(app);
    }
}

impl ExampleApp for SplitFooterStreamingExample {
    fn run(&mut self, app: &mut App) {
        if self.root.is_some() {
            self.destroy(app);
        }

        app.set_screen_mode(ScreenMode::SplitFooter {
            height: FOOTER_HEIGHT,
        });
        app.set_background_color(hex("#0B1220"));

        let root = create_panel(
            app,
            app.root(),
            PanelOpts::new()
                .id("sfs-shell")
                .direction(FlexDirection::Column)
                .width(pct(100.0))
                .height(pct(100.0))
                .padding(1)
                .background(hex("#101A2D")),
        );

        let _title = create_text(
            app,
            root,
            &TextOpts::new("Split Footer Surface Streaming Demo")
                .fg(hex("#F4F8FF"))
                .height(1)
                .shrink(0.0),
        );

        let scroll = ScrollBox::new(
            app,
            root,
            ScrollBoxOpts {
                id: "sfs-scrollback",
                grow: 1.0,
                ..ScrollBoxOpts::default()
            },
        );

        let status = create_text(
            app,
            root,
            &TextOpts {
                fg: Some(hex("#A8C0E4")),
                height: Some(6),
                flex_shrink: Some(0.0),
                ..TextOpts::default()
            },
        );

        self.root = Some(root);
        self.scroll = Some(scroll);
        self.status = Some(status);
        self.scenario = 2;
        self.inline_prefix = false;
        self.auto = true;
        self.interval_ms = DEFAULT_INTERVAL_MS;
        self.next_step = Some(Instant::now() + Duration::from_millis(DEFAULT_INTERVAL_MS));

        self.replay(app, "Started markdown sample.".to_string());
    }

    fn destroy(&mut self, app: &mut App) {
        if let Some(root) = self.root.take() {
            app.engine().remove_node(root);
        }
        self.scroll = None;
        self.status = None;
        self.run = None;
        self.next_step = None;
        self.last_status.clear();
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
            Key::Character('1') => {
                self.set_scenario(app, 0);
                true
            }
            Key::Character('2') => {
                self.set_scenario(app, 1);
                true
            }
            Key::Character('3') => {
                self.set_scenario(app, 2);
                true
            }
            Key::Character('r') | Key::Character('R') => {
                let reason = format!("Replaying {} sample.", SCENARIO_TITLES[self.scenario]);
                self.replay(app, reason);
                true
            }
            Key::Character('n') | Key::Character('N') => {
                self.step(app);
                true
            }
            Key::Character('a') | Key::Character('A') => {
                self.toggle_auto(app);
                true
            }
            Key::Character('i') | Key::Character('I') => {
                self.inline_prefix = !self.inline_prefix;
                let reason = if self.inline_prefix {
                    "Inline-prefix mode enabled."
                } else {
                    "New-line mode enabled."
                };
                self.replay(app, reason.to_string());
                true
            }
            Key::Character('[') => {
                self.adjust_interval(app, INTERVAL_STEP_MS as i64);
                true
            }
            Key::Character(']') => {
                self.adjust_interval(app, -(INTERVAL_STEP_MS as i64));
                true
            }
            _ => false,
        }
    }

    fn on_tick(&mut self, app: &mut App) {
        if self.root.is_none() {
            return;
        }
        if let Some(scroll) = &mut self.scroll
            && let Some(layout) = app.layout_of(scroll.node())
        {
            scroll.set_visible_rows(app, usize::from(layout.content_height).max(1));
        }
        if self.auto {
            let now = Instant::now();
            let due = self.next_step.is_none_or(|deadline| now >= deadline);
            if due {
                self.step(app);
                self.next_step = Some(now + Duration::from_millis(self.interval_ms));
            }
        }
    }
}
