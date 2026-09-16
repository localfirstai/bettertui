//! ScrollBox example — Rust port of the vanilla-ts `scrollBox.example.ts` module.
//!
//! Fidelity notes: the TS example composes each row from a nested `Box` of
//! fixed-width `Text` cells; the engine-only [`ScrollBox`] widget keeps a
//! plain line buffer, so rows are flattened into rich SGR spans (index, name,
//! status and description cells plus the alternating row background band).
//! The TS debug keys are intentionally not ported.

use crate::app::{App, KeyEvent, is_ctrl_c};
use crate::types::ExampleApp;
use crate::widgets::prelude::*;
use bettertui_engine::event_bus::Key;
use bettertui_engine::taffy::{AlignItems, FlexDirection, Gap, LayoutProps, RectValues, Sizing};
use bettertui_engine::tree::{BorderStyle, Color, NodeId};

/// Background painted behind even rows.
const ROW_BG_EVEN: &str = "#24283b";

/// Background painted behind odd rows (the app background).
const ROW_BG_ODD: &str = "#1a1b26";

/// Status labels shown in the third column, cycled by row index.
const STATUS_LABELS: [&str; 3] = ["Active", "Pending", "Error"];

/// Status colors paired with [`STATUS_LABELS`].
const STATUS_COLORS: [&str; 3] = ["#9ece6a", "#e0af68", "#f7768e"];

/// Total band width of a row, so the alternating background spans the list.
const ROW_BAND_WIDTH: usize = 76;

/// Parses a hex color from the TS palette, falling back to the default color.
fn color(hex: &str) -> Color {
    Color::parse(hex).unwrap_or(Color::Default)
}

/// Composes one data row as rich spans, mirroring the TS `makeRow`.
fn make_row(index: usize) -> String {
    let row_bg = if index.is_multiple_of(2) {
        color(ROW_BG_EVEN)
    } else {
        color(ROW_BG_ODD)
    };
    let status_index = index % 3;
    let status = STATUS_LABELS[status_index];
    let description = format!("Description for item {}", index + 1);

    let mut spans = vec![
        Span::new(" ").bg(row_bg),
        Span::new(format!("{:>4}", index + 1))
            .fg(color("#565f89"))
            .bg(row_bg),
        Span::new("  ").bg(row_bg),
        Span::new(format!("Item {:<13}", index + 1))
            .fg(color("#c0caf5"))
            .bg(row_bg),
        Span::new("  ").bg(row_bg),
        Span::new(format!("{status:<10}"))
            .fg(color(STATUS_COLORS[status_index]))
            .bg(row_bg),
        Span::new("  ").bg(row_bg),
        Span::new(description.clone())
            .fg(color("#a9b1d6"))
            .bg(row_bg),
    ];

    let visible = 39 + description.chars().count();
    if visible < ROW_BAND_WIDTH {
        spans.push(Span::new(" ".repeat(ROW_BAND_WIDTH - visible)).bg(row_bg));
    }
    encode_spans(&spans)
}

/// Full layout for the scroll box: TS `flexGrow/shrink 1`, `flexBasis 0`,
/// `minHeight 0` plus the one-cell border inset the kit applies via style.
fn scroll_box_layout() -> LayoutProps {
    LayoutProps {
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

/// Layout for the column-header band: TS row with `gap: 2`, `paddingX: 1`,
/// fixed height of one cell.
fn column_header_layout() -> LayoutProps {
    LayoutProps {
        direction: FlexDirection::Row,
        height: Some(px(1)),
        flex_shrink: 0.0,
        gap: Some(Gap {
            row: 2.0,
            column: 2.0,
        }),
        padding: Some(RectValues {
            left: Some(1.0),
            right: Some(1.0),
            ..RectValues::default()
        }),
        ..LayoutProps::default()
    }
}

/// UI nodes owned by the example between `run` and `destroy`.
struct ScrollBoxUi {
    root: NodeId,
    scroll_box: ScrollBox,
    item_count: usize,
}

/// Scroll Box example - Rust port of the vanilla-ts `scroll_box.example.ts` module.
#[derive(Default)]
pub struct ScrollBoxExample {
    ui: Option<ScrollBoxUi>,
}

/// Factory used by the launcher and the standalone binary.
pub fn create() -> Box<dyn ExampleApp> {
    Box::new(ScrollBoxExample::default())
}

impl ExampleApp for ScrollBoxExample {
    fn run(&mut self, app: &mut App) {
        app.set_background_color(color("#1a1b26"));

        let root = create_panel(
            app,
            app.root(),
            PanelOpts::new()
                .id("scrollbox-example-root")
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
                "ScrollBox Component Example",
                color("#7aa2f7"),
            )]))
            .height(1)
            .shrink(0.0),
        );

        let col_headers = create_panel(
            app,
            root,
            PanelOpts::new()
                .direction(FlexDirection::Row)
                .height(px(1))
                .shrink(0.0)
                .background(color("#292e42")),
        );
        app.engine().set_layout(col_headers, column_header_layout());
        create_text(
            app,
            col_headers,
            &TextOpts {
                width: Some(px(4)),
                ..TextOpts::new("   #").fg(color("#7aa2f7"))
            },
        );
        create_text(
            app,
            col_headers,
            &TextOpts {
                width: Some(px(18)),
                ..TextOpts::new("Name").fg(color("#7aa2f7"))
            },
        );
        create_text(
            app,
            col_headers,
            &TextOpts {
                width: Some(px(10)),
                ..TextOpts::new("Status").fg(color("#7aa2f7"))
            },
        );
        create_text(
            app,
            col_headers,
            &TextOpts::new("Description").fg(color("#7aa2f7")),
        );

        let mut scroll_box = ScrollBox::new(
            app,
            root,
            ScrollBoxOpts {
                id: "main-scroll",
                border: Some(
                    BorderOpts::new(color("#414868"))
                        .style(BorderStyle::Solid)
                        .focused_color(color("#7aa2f7")),
                ),
                grow: 1.0,
                ..ScrollBoxOpts::default()
            },
        );
        app.engine()
            .set_layout(scroll_box.node(), scroll_box_layout());
        for index in 0..50 {
            scroll_box.add_row(app, make_row(index));
        }

        let footer = create_panel(
            app,
            root,
            PanelOpts::new()
                .direction(FlexDirection::Row)
                .height(px(1))
                .shrink(0.0)
                .align(AlignItems::Center)
                .gap(2),
        );
        create_text(
            app,
            footer,
            &TextOpts::new(
                "↑↓ scroll  ·  PgUp/PgDn page  ·  Home/End edges  ·  A add row  ·  Ctrl+C quit",
            )
            .fg(color("#414868")),
        );

        self.ui = Some(ScrollBoxUi {
            root,
            scroll_box,
            item_count: 50,
        });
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
        if key.key == Key::Character('a') {
            ui.scroll_box.add_row(app, make_row(ui.item_count));
            ui.item_count += 1;
            return true;
        }
        ui.scroll_box.on_key(app, key)
    }

    fn on_tick(&mut self, app: &mut App) {
        let Some(ui) = &mut self.ui else {
            return;
        };
        if let Some(layout) = app.layout_of(ui.scroll_box.node()) {
            ui.scroll_box
                .set_visible_rows(app, usize::from(layout.content_height));
        }
    }
}
