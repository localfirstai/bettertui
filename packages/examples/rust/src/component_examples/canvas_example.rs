//! Canvas (Screen) example — Rust port of the vanilla-ts `canvas.example.ts`
//! module.
//!
//! The TS example builds an "App Shell" with the framework `Screen` widget
//! (header / body / footer slots); the engine-only port reproduces the same
//! skeleton with plain panels. The TS header/footer use one-sided borders and
//! the sidebar a right-only border — the kit's [`BorderOpts`] is uniform, so
//! the per-side border insets are applied directly through the engine layout
//! (`set_layout` with a partial [`RectValues`] border) plus the border style
//! on the node style. The resize status line is driven from `on_tick` because
//! [`ExampleApp`] has no resize hook. The TS debug keys are not ported.

use crate::app::{App, KeyEvent, is_ctrl_c};
use crate::types::ExampleApp;
use crate::widgets::prelude::*;
use bettertui_engine::taffy::{AlignItems, FlexDirection, LayoutProps, RectValues};
use bettertui_engine::text::TextAlign;
use bettertui_engine::tree::{BorderStyle, Color, NodeId, Overflow, Style};

/// Sidebar navigation entries: `(name, description, value)`.
const NAV_ITEMS: [(&str, &str, &str); 7] = [
    ("Dashboard", "Overview & metrics", "dashboard"),
    ("Projects", "Manage your projects", "projects"),
    ("Tasks", "Your open tasks", "tasks"),
    ("Calendar", "Schedule & upcoming events", "calendar"),
    ("Messages", "Team communications", "messages"),
    ("Reports", "Analytics and exports", "reports"),
    ("Settings", "Workspace configuration", "settings"),
];

/// Body copy for a navigation value, mirroring the TS `PAGE_CONTENT` record.
fn page_content(value: &str) -> &'static str {
    match value {
        "dashboard" => {
            "Welcome back!\n\nYou have 3 open tasks, 2 upcoming meetings,\nand 1 new message."
        }
        "projects" => {
            "Active projects:\n• BetterTUI (in progress)\n• Docs Site (review)\n• CLI Tools (planning)"
        }
        "tasks" => {
            "Open tasks:\n☐ Fix layout engine test\n☐ Write component docs\n☐ Publish 0.1.0 release"
        }
        "calendar" => {
            "Today:\n10:00 Team standup\n14:30 Design review\n\nTomorrow:\n09:00 Sprint planning"
        }
        "messages" => {
            "Unread (2):\n• Alice: Great work on the layout engine!\n• Bob: Ready for code review?"
        }
        "reports" => {
            "Last 7 days:\nBuild time:     avg 1.2s\nTest coverage:  87%\nBundle size:    142 KB"
        }
        "settings" => "Theme: Midnight\nFont: Monospace\nTabSize: 2\nAutoSave: true",
        _ => "",
    }
}

/// Parses a hex color from the TS palette, falling back to the default color.
fn color(hex: &str) -> Color {
    Color::parse(hex).unwrap_or(Color::Default)
}

/// Uniform horizontal padding (`paddingX` in the TS example).
fn padding_x(cells: f32) -> RectValues {
    RectValues {
        left: Some(cells),
        right: Some(cells),
        ..RectValues::default()
    }
}

/// Bottom-only border inset (TS `border: ["bottom"]`).
fn bottom_border() -> RectValues {
    RectValues {
        bottom: Some(1.0),
        ..RectValues::default()
    }
}

/// Right-only border inset (TS sidebar `border: ["right"]`).
fn right_border() -> RectValues {
    RectValues {
        right: Some(1.0),
        ..RectValues::default()
    }
}

/// Header panel layout: TS `height: 3`, centered row, `paddingX: 2`,
/// bottom border.
fn header_layout() -> LayoutProps {
    LayoutProps {
        direction: FlexDirection::Row,
        height: Some(px(3)),
        flex_shrink: 0.0,
        align: AlignItems::Center,
        padding: Some(padding_x(2.0)),
        border: Some(bottom_border()),
        ..LayoutProps::default()
    }
}

/// Sidebar panel layout: TS `width: 22`, `paddingY: 1`, right border,
/// column flow.
fn sidebar_layout() -> LayoutProps {
    LayoutProps {
        direction: FlexDirection::Column,
        width: Some(px(22)),
        flex_shrink: 0.0,
        padding: Some(RectValues {
            top: Some(1.0),
            bottom: Some(1.0),
            ..RectValues::default()
        }),
        border: Some(right_border()),
        ..LayoutProps::default()
    }
}

/// Footer panel layout: TS `height: 1`, centered row, `paddingX: 2`.
fn footer_layout() -> LayoutProps {
    LayoutProps {
        direction: FlexDirection::Row,
        height: Some(px(1)),
        flex_shrink: 0.0,
        align: AlignItems::Center,
        padding: Some(padding_x(2.0)),
        ..LayoutProps::default()
    }
}

/// Sidebar `Select` colors: TS overrides layered over the TS component
/// defaults.
fn nav_colors() -> SelectColors {
    SelectColors {
        text: color("#a9b1d6"),
        focused_text: color("#f7fafc"),
        selected_text: color("#7aa2f7"),
        selected_background: color("#2a2e43"),
        description: color("#94a3b8"),
        selected_description: color("#cbd5e1"),
        scroll_track: color("#414868"),
        scroll_thumb: color("#7aa2f7"),
    }
}

/// Updates the title and body panes for the nav entry at `index` (TS
/// `showPage`).
fn show_page(app: &mut App, ui: &mut CanvasUi, index: usize) {
    let Some((name, _, value)) = NAV_ITEMS.get(index).copied() else {
        return;
    };
    set_text(
        app,
        ui.content_title,
        encode_spans(&[bold_fg(name, color("#7aa2f7"))]),
    );
    set_text(app, ui.content_body, page_content(value));
}

/// UI nodes owned by the example between `run` and `destroy`.
struct CanvasUi {
    root: NodeId,
    select_list: SelectList,
    content_title: NodeId,
    content_body: NodeId,
    footer_status: NodeId,
    last_size: Option<(u16, u16)>,
}

/// Canvas example - Rust port of the vanilla-ts `canvas.example.ts` module.
#[derive(Default)]
pub struct CanvasExample {
    ui: Option<CanvasUi>,
}

/// Factory used by the launcher and the standalone binary.
pub fn create() -> Box<dyn ExampleApp> {
    Box::new(CanvasExample::default())
}

impl ExampleApp for CanvasExample {
    fn run(&mut self, app: &mut App) {
        app.set_background_color(color("#1a1b26"));

        let root = create_panel(
            app,
            app.root(),
            PanelOpts::new()
                .id("canvas-example")
                .direction(FlexDirection::Column)
                .width(pct(100.0))
                .height(pct(100.0))
                .background(color("#1a1b26")),
        );

        let header = create_panel(
            app,
            root,
            PanelOpts::new()
                .direction(FlexDirection::Row)
                .height(px(3))
                .shrink(0.0)
                .align(AlignItems::Center)
                .background(color("#24283b")),
        );
        app.engine().set_layout(header, header_layout());
        app.engine().set_style(
            header,
            Style {
                border_style: Some(BorderStyle::Solid),
                border_color: Some(color("#414868")),
                text_align: Some(TextAlign::Center),
                ..Style::new()
            },
        );
        create_text(
            app,
            header,
            &TextOpts::new(" BetterTUI App Shell (Canvas/Screen Example) ")
                .fg(color("#e5e9f0"))
                .bold(),
        );
        create_text(app, header, &TextOpts::new("v0.1.0").fg(color("#565f89")));

        let body = create_panel(
            app,
            root,
            PanelOpts::new().direction(FlexDirection::Row).grow(1.0),
        );

        let sidebar = create_panel(
            app,
            body,
            PanelOpts::new()
                .id("sidebar")
                .direction(FlexDirection::Column)
                .width(px(22))
                .shrink(0.0),
        );
        app.engine().set_layout(sidebar, sidebar_layout());
        app.engine().set_style(
            sidebar,
            Style {
                border_style: Some(BorderStyle::Solid),
                border_color: Some(color("#414868")),
                overflow: Some(Overflow::Hidden),
                ..Style::new()
            },
        );

        let select_list = SelectList::new(
            app,
            sidebar,
            SelectOpts {
                id: "sidenav",
                options: NAV_ITEMS
                    .iter()
                    .map(|(name, description, value)| {
                        SelectOption::new(*name, *description, *value)
                    })
                    .collect(),
                selected_index: 0,
                visible_rows: NAV_ITEMS.len(),
                show_description: false,
                show_scroll_indicator: false,
                wrap_selection: false,
                fast_scroll_step: 5,
                colors: nav_colors(),
            },
        );

        let main_area = create_panel(
            app,
            body,
            PanelOpts::new()
                .direction(FlexDirection::Column)
                .grow(1.0)
                .padding(2)
                .gap(1),
        );
        let content_title = create_text(
            app,
            main_area,
            &TextOpts::new("").height(1).shrink(0.0).fg(color("#7aa2f7")),
        );
        let content_body = create_text(
            app,
            main_area,
            &TextOpts::new("").grow(1.0).wrap(true).fg(color("#c0caf5")),
        );

        let footer = create_panel(
            app,
            root,
            PanelOpts::new()
                .direction(FlexDirection::Row)
                .height(px(1))
                .shrink(0.0)
                .align(AlignItems::Center)
                .background(color("#292e42")),
        );
        app.engine().set_layout(footer, footer_layout());
        let footer_status = create_text(
            app,
            footer,
            &TextOpts::new("↑↓ navigate  ·  Enter select  ·  Ctrl+C quit").fg(color("#565f89")),
        );

        let mut ui = CanvasUi {
            root,
            select_list,
            content_title,
            content_body,
            footer_status,
            last_size: Some((app.width(), app.height())),
        };
        show_page(app, &mut ui, 0);
        ui.select_list.focus(app);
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
        if !ui.select_list.on_key(app, key.clone()) {
            return false;
        }
        if let Some(index) = ui.select_list.take_selection_changed() {
            show_page(app, ui, index);
        }
        if let Some(index) = ui.select_list.take_activated() {
            show_page(app, ui, index);
        }
        true
    }

    fn on_tick(&mut self, app: &mut App) {
        let Some(ui) = &mut self.ui else {
            return;
        };
        if let Some(layout) = app.layout_of(ui.select_list.node()) {
            ui.select_list
                .set_visible_rows(app, usize::from(layout.content_height));
        }
        let size = (app.width(), app.height());
        if ui.last_size != Some(size) {
            ui.last_size = Some(size);
            set_text(
                app,
                ui.footer_status,
                format!(
                    "↑↓ navigate  ·  Ctrl+C quit  ·  terminal: {}×{}",
                    size.0, size.1
                ),
            );
        }
    }
}
