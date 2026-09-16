//! TextNode example — Rust port of the vanilla-ts `textNode.example.ts`
//! module.
//!
//! The TS example composes `TextNode` trees inside `Text` renderables; the
//! engine-only equivalent flattens each composition into a single rich
//! SGR-encoded string via [`crate::rich`], preserving the section numbering,
//! palette and attribute coverage. Section 4's per-frame child mutation is
//! re-rendered from `on_tick` (~30 fps, matching the TS frame callback). The
//! TS debug keys are not ported.

use crate::app::{App, KeyEvent, is_ctrl_c};
use crate::types::ExampleApp;
use crate::widgets::prelude::*;
use bettertui_engine::taffy::FlexDirection;
use bettertui_engine::tree::{Color, NodeId};

/// Parses a hex color from the TS palette, falling back to the default color.
fn color(hex: &str) -> Color {
    Color::parse(hex).unwrap_or(Color::Default)
}

/// Adds one numbered section label (`fg #565f89`, one row tall).
fn section(app: &mut App, parent: NodeId, label: &str) {
    create_text(
        app,
        parent,
        &TextOpts::new(label.to_string())
            .fg(color("#565f89"))
            .height(1)
            .shrink(0.0),
    );
}

/// Adds a section content line sized like the TS `width: 70` text nodes.
fn content_line(app: &mut App, parent: NodeId, spans: &[Span]) -> NodeId {
    create_text(
        app,
        parent,
        &TextOpts {
            width: Some(px(70)),
            ..TextOpts::new(encode_spans(spans)).shrink(0.0)
        },
    )
}

/// Re-renders the section 4 line for the current tick count.
fn render_live_tick(app: &mut App, ui: &mut TextNodeUi) {
    set_text(
        app,
        ui.live_text,
        encode_spans(&[
            Span::new("Tick: ").fg(color("#a9b1d6")),
            Span::new(ui.tick_count.to_string())
                .fg(color("#e0af68"))
                .bold(),
            Span::new("  (updates every frame)").fg(color("#565f89")),
        ]),
    );
}

/// UI nodes owned by the example between `run` and `destroy`.
struct TextNodeUi {
    root: NodeId,
    live_text: NodeId,
    tick_count: usize,
}

/// Text Node example - Rust port of the vanilla-ts `text_node.example.ts` module.
#[derive(Default)]
pub struct TextNodeExample {
    ui: Option<TextNodeUi>,
}

/// Factory used by the launcher and the standalone binary.
pub fn create() -> Box<dyn ExampleApp> {
    Box::new(TextNodeExample::default())
}

impl ExampleApp for TextNodeExample {
    fn run(&mut self, app: &mut App) {
        app.set_background_color(color("#1a1b26"));

        let root = create_panel(
            app,
            app.root(),
            PanelOpts::new()
                .id("textnode-example-root")
                .direction(FlexDirection::Column)
                .width(pct(100.0))
                .height(pct(100.0))
                .padding(1)
                .gap(1),
        );

        create_text(
            app,
            root,
            &TextOpts::new(encode_spans(&[bold_fg(
                "TextNode Component Example",
                color("#7aa2f7"),
            )]))
            .height(1)
            .shrink(0.0),
        );
        create_text(
            app,
            root,
            &TextOpts::new("─".repeat(70))
                .fg(color("#414868"))
                .height(1)
                .shrink(0.0),
        );

        section(app, root, "1. Basic composition");
        content_line(
            app,
            root,
            &[
                Span::new("Status: ").fg(color("#a9b1d6")),
                Span::new("OK").fg(color("#9ece6a")).bold(),
            ],
        );

        section(app, root, "2. Nested style inheritance");
        content_line(
            app,
            root,
            &[
                Span::new("Plain → ").fg(color("#c0caf5")),
                Span::new("Bold Blue").fg(color("#7aa2f7")).bold(),
                Span::new(" → Italic Yellow").fg(color("#e0af68")).italic(),
                Span::new(" → Underline Purple")
                    .fg(color("#bb9af7"))
                    .underline(),
            ],
        );

        section(app, root, "3. All text attributes");
        content_line(
            app,
            root,
            &[
                Span::new("bold").fg(color("#c0caf5")).bold(),
                Span::new("  "),
                Span::new("italic").fg(color("#c0caf5")).italic(),
                Span::new("  "),
                Span::new("underline").fg(color("#c0caf5")).underline(),
                Span::new("  "),
                Span::new("dim").fg(color("#c0caf5")).dim(),
                Span::new("  "),
                Span::new("strikethrough")
                    .fg(color("#c0caf5"))
                    .strikethrough(),
                Span::new("  "),
            ],
        );

        section(app, root, "4. Live update (mutate children each frame)");
        let live_text = content_line(app, root, &[]);

        section(app, root, "5. TextNode.fromNodes()");
        content_line(
            app,
            root,
            &[
                Span::new("BetterTUI").fg(color("#7aa2f7")).bold(),
                Span::new(" — ").fg(color("#c0caf5")),
                Span::new("fast").fg(color("#9ece6a")).italic(),
                Span::new(", ").fg(color("#c0caf5")),
                Span::new("typed").fg(color("#bb9af7")).underline(),
                Span::new(", composable terminal UI").fg(color("#c0caf5")),
            ],
        );

        let mut ui = TextNodeUi {
            root,
            live_text,
            tick_count: 0,
        };
        render_live_tick(app, &mut ui);
        self.ui = Some(ui);
    }

    fn destroy(&mut self, app: &mut App) {
        if let Some(ui) = self.ui.take() {
            app.engine().remove_node(ui.root);
            app.request_render();
        }
    }

    fn on_key(&mut self, app: &mut App, key: KeyEvent) -> bool {
        if is_ctrl_c(&key) {
            app.quit();
            return true;
        }
        false
    }

    fn on_tick(&mut self, app: &mut App) {
        let Some(ui) = &mut self.ui else {
            return;
        };
        ui.tick_count += 1;
        render_live_tick(app, ui);
    }
}
