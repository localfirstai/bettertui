//! Textarea example — Rust port of the vanilla-ts `textarea.example.ts`
//! module.
//!
//! A bordered editor panel hosts the [`TextArea`] widget; the stats bar is
//! recomputed with the TS example's counting rules after every consumed
//! editing key. The editor's visible row count is synced from the panel's
//! computed layout each tick. TS selection and read/write-toggle features
//! have no widget counterpart and are help-text only in the TS source; the TS
//! debug keys are not ported.

use crate::app::{App, KeyEvent, is_ctrl_c};
use crate::types::ExampleApp;
use crate::widgets::prelude::*;
use bettertui_engine::taffy::{FlexDirection, LayoutProps, RectValues, Sizing};
use bettertui_engine::tree::{BorderStyle, Color, NodeId};

/// Parses a hex color from the TS palette, falling back to the default color.
fn color(hex: &str) -> Color {
    Color::parse(hex).unwrap_or(Color::Default)
}

/// Initial editor buffer, identical to the TS `initialContent` lines.
fn initial_content() -> String {
    [
        "// Welcome to the Textarea component example.",
        "// This is a multi-line editable field.",
        "//",
        "// Features:",
        "//   • Full cursor movement (arrows, Home, End, PgUp, PgDn)",
        "//   • Word-wrap mode",
        "//   • Text selection",
        "//   • Read/write mode toggle (press Ctrl+R)",
        "//",
        "// Start typing below:",
        "",
    ]
    .join("\n")
}

/// Editor panel layout: TS `flexGrow/shrink 1`, `flexBasis 0`, `minHeight 0`
/// plus the one-cell border inset for the round title box.
fn editor_box_layout() -> LayoutProps {
    LayoutProps {
        direction: FlexDirection::Column,
        flex_grow: 1.0,
        flex_shrink: 1.0,
        flex_basis: Some(Sizing::Points(0.0)),
        min_height: Some(Sizing::Points(0.0)),
        border: Some(RectValues {
            top: Some(1.0),
            right: Some(1.0),
            bottom: Some(1.0),
            left: Some(1.0),
        }),
        ..LayoutProps::default()
    }
}

/// Recomputes the stats bar with the TS counting rules (`updateStats`).
fn update_stats(app: &mut App, ui: &mut TextAreaUi) {
    let value = ui.editor.text();
    let chars = value.chars().count();
    let words = value.split_whitespace().count();
    let lines = if value.is_empty() {
        0
    } else {
        value.split('\n').count()
    };
    set_text(
        app,
        ui.stats_text,
        encode_spans(&[
            bold_fg("Stats:", color("#7aa2f7")),
            Span::new(" "),
            Span::new(format!("{chars} chars  ·  {words} words  ·  {lines} lines"))
                .fg(color("#c0caf5")),
        ]),
    );
}

/// UI nodes owned by the example between `run` and `destroy`.
struct TextAreaUi {
    root: NodeId,
    editor_box: NodeId,
    editor: TextArea,
    stats_text: NodeId,
}

/// Textarea example - Rust port of the vanilla-ts `textarea.example.ts` module.
#[derive(Default)]
pub struct TextareaExample {
    ui: Option<TextAreaUi>,
}

/// Factory used by the launcher and the standalone binary.
pub fn create() -> Box<dyn ExampleApp> {
    Box::new(TextareaExample::default())
}

impl ExampleApp for TextareaExample {
    fn run(&mut self, app: &mut App) {
        app.set_background_color(color("#1a1b26"));

        let root = create_panel(
            app,
            app.root(),
            PanelOpts::new()
                .id("textarea-example-root")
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
                "Textarea Component Example",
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
        create_text(
            app,
            root,
            &TextOpts::new("Multi-line text editor  ·  wrapMode: word")
                .fg(color("#565f89"))
                .height(1)
                .shrink(0.0),
        );

        let editor_box = create_panel(
            app,
            root,
            PanelOpts::new().grow(1.0).shrink(1.0).min_height(0).border(
                BorderOpts::new(color("#414868"))
                    .style(BorderStyle::Dotted)
                    .focused_color(color("#7aa2f7"))
                    .title(" editor.ts "),
            ),
        );
        app.engine().set_layout(editor_box, editor_box_layout());

        let editor = TextArea::new(
            app,
            editor_box,
            TextAreaOpts {
                id: "main-editor",
                initial_text: initial_content(),
                visible_rows: 6,
                text_color: color("#c0caf5"),
                cursor_color: color("#7aa2f7"),
                wrap: true,
            },
        );

        let stats_text = create_text(
            app,
            root,
            &TextOpts::new("").height(1).shrink(0.0).fg(color("#a9b1d6")),
        );

        create_text(
            app,
            root,
            &TextOpts::new("Ctrl+C quit")
                .fg(color("#414868"))
                .height(1)
                .shrink(0.0),
        );

        let mut ui = TextAreaUi {
            root,
            editor_box,
            editor,
            stats_text,
        };
        ui.editor.focus(app);
        update_stats(app, &mut ui);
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
        let Some(ui) = &mut self.ui else {
            return false;
        };
        if !ui.editor.on_key(app, key) {
            return false;
        }
        update_stats(app, ui);
        true
    }

    fn on_tick(&mut self, app: &mut App) {
        let Some(ui) = &mut self.ui else {
            return;
        };
        if let Some(layout) = app.layout_of(ui.editor_box) {
            ui.editor
                .set_visible_rows(app, usize::from(layout.content_height));
        }
    }
}
