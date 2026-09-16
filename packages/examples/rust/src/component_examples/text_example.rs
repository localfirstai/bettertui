use crate::app::App;
use crate::types::ExampleApp;
use crate::widgets::prelude::*;
use bettertui_engine::taffy::{FlexDirection, FlexWrap};
use bettertui_engine::text::{WrapMode, wrap_text};
use bettertui_engine::tree::{Color, NodeId};

/// Text example - Rust port of the vanilla-ts `text.example.ts` module.
///
/// Deviations from the TS source: the engine span vocabulary has no blink
/// attribute, so the `blink` demo label falls back to inverse video, and
/// truncation is applied by slicing the paragraph to the node width and
/// appending an ellipsis instead of relying on an engine `truncate` flag.
pub struct TextExample {
    root: NodeId,
    live: NodeId,
    frames: u64,
}

/// Factory used by the launcher and the standalone binary.
pub fn create() -> Box<dyn ExampleApp> {
    Box::new(TextExample {
        root: NodeId::default(),
        live: NodeId::default(),
        frames: 0,
    })
}

/// Parses a TS hex color literal into an engine color.
fn hex_color(hex: &str) -> Color {
    Color::parse(hex).expect("valid hex color")
}

/// Re-seeds `hidden: false` through the subtree rooted at `node`.
///
/// `create_panel` derives the node style from `PanelOpts::visible`, whose
/// derived default is `false`; engine styles merge per field, so pushing an
/// explicit `hidden: false` onto every node restores the intended visible
/// state without touching the shared widget kit.
/// Shortens `text` to `max_width` cells, ending with an ellipsis when cut.
fn truncate_with_ellipsis(text: &str, max_width: u16) -> String {
    let lines = wrap_text(text, max_width, WrapMode::Char);
    let Some(first) = lines.first() else {
        return String::new();
    };
    if lines.len() == 1 {
        return text.to_string();
    }
    let mut cut = text[first.byte_offset..first.byte_offset + first.byte_len]
        .chars()
        .take(usize::from(max_width.saturating_sub(1)))
        .collect::<String>();
    cut.push('…');
    cut
}

impl ExampleApp for TextExample {
    fn run(&mut self, app: &mut App) {
        app.set_background_color(hex_color("#1a1b26"));

        let tree_root = app.root();
        let root = create_panel(
            app,
            tree_root,
            PanelOpts::new()
                .id("text-example-root")
                .direction(FlexDirection::Column)
                .width(pct(100.0))
                .height(pct(100.0))
                .padding(1)
                .gap(1),
        );
        self.root = root;

        create_text(
            app,
            root,
            &TextOpts::new("Text Component Examples")
                .fg(hex_color("#7aa2f7"))
                .bold()
                .height(1)
                .shrink(0.0),
        );
        create_text(
            app,
            root,
            &TextOpts::new("─".repeat(70))
                .fg(hex_color("#414868"))
                .height(1)
                .shrink(0.0),
        );

        create_text(
            app,
            root,
            &TextOpts::new("1. Plain text")
                .fg(hex_color("#565f89"))
                .height(1)
                .shrink(0.0),
        );
        create_text(
            app,
            root,
            &TextOpts::new("Plain text — no styling applied.")
                .fg(hex_color("#c0caf5"))
                .shrink(0.0),
        );

        create_text(
            app,
            root,
            &TextOpts::new("2. Style helpers")
                .fg(hex_color("#565f89"))
                .height(1)
                .shrink(0.0),
        );

        let styles_row = create_panel(
            app,
            root,
            PanelOpts {
                wrap: Some(FlexWrap::Wrap),
                ..PanelOpts::new().gap(2).shrink(0.0)
            },
        );
        for (label, attrs) in [
            ("bold", SpanAttrs::BOLD),
            ("italic", SpanAttrs::ITALIC),
            ("underline", SpanAttrs::UNDERLINE),
            ("dim", SpanAttrs::DIM),
            ("strikethrough", SpanAttrs::STRIKETHROUGH),
            ("blink", SpanAttrs::INVERSE),
        ] {
            create_text(
                app,
                styles_row,
                &TextOpts::new(encode_spans(&[Span::new(label).attrs(attrs)]))
                    .fg(hex_color("#c0caf5"))
                    .shrink(0.0),
            );
        }

        create_text(
            app,
            root,
            &TextOpts::new("3. Colors")
                .fg(hex_color("#565f89"))
                .height(1)
                .shrink(0.0),
        );

        let colors_row = create_panel(
            app,
            root,
            PanelOpts {
                wrap: Some(FlexWrap::Wrap),
                ..PanelOpts::new().gap(2).shrink(0.0)
            },
        );
        for (name, hex) in [
            ("red", "#f7768e"),
            ("green", "#9ece6a"),
            ("blue", "#7aa2f7"),
            ("yellow", "#e0af68"),
            ("purple", "#bb9af7"),
            ("cyan", "#7dcfff"),
        ] {
            create_text(
                app,
                colors_row,
                &TextOpts::new(encode_spans(&[Span::new(name).fg(hex_color(hex)).bold()]))
                    .shrink(0.0),
            );
        }

        create_text(
            app,
            root,
            &TextOpts::new("4. Word-wrap (width: 50)")
                .fg(hex_color("#565f89"))
                .height(1)
                .shrink(0.0),
        );
        create_text(
            app,
            root,
            &TextOpts {
                width: Some(px(50)),
                ..TextOpts::new(
                    "This is a long paragraph that wraps at word boundaries when it \
                     exceeds the container width.",
                )
                .wrap(true)
                .fg(hex_color("#a9b1d6"))
                .shrink(0.0)
            },
        );

        create_text(
            app,
            root,
            &TextOpts::new("5. Truncation (width: 30)")
                .fg(hex_color("#565f89"))
                .height(1)
                .shrink(0.0),
        );
        create_text(
            app,
            root,
            &TextOpts {
                width: Some(px(30)),
                ..TextOpts::new(truncate_with_ellipsis(
                    "This text is very long and will be truncated with an ellipsis",
                    30,
                ))
                .fg(hex_color("#a9b1d6"))
                .shrink(0.0)
            },
        );

        create_text(
            app,
            root,
            &TextOpts::new("6. Live TextNode update (frame counter)")
                .fg(hex_color("#565f89"))
                .height(1)
                .shrink(0.0),
        );

        let live = create_text(
            app,
            root,
            &TextOpts {
                width: Some(px(40)),
                ..TextOpts::new(encode_spans(&[
                    Span::new("Frames rendered: ").fg(hex_color("#a9b1d6")),
                    Span::new("0").fg(hex_color("#e0af68")).bold(),
                ]))
                .shrink(0.0)
            },
        );
        self.live = live;
        self.frames = 0;

        app.request_render();
    }

    fn destroy(&mut self, app: &mut App) {
        if self.root != NodeId::default() {
            app.engine().remove_node(self.root);
        }
        self.root = NodeId::default();
        self.live = NodeId::default();
        self.frames = 0;
    }

    fn on_tick(&mut self, app: &mut App) {
        if self.live == NodeId::default() {
            return;
        }
        self.frames += 1;
        set_text(
            app,
            self.live,
            encode_spans(&[
                Span::new("Frames rendered: ").fg(hex_color("#a9b1d6")),
                Span::new(self.frames.to_string())
                    .fg(hex_color("#e0af68"))
                    .bold(),
            ]),
        );
    }
}
