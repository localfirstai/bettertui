//! Layout System demo — Rust port of `layoutSystem.example.ts`.
//!
//! An interactive tour of the layout engine: a header/footer chrome around a
//! body whose flex configuration is rewritten live by six demos — horizontal
//! sidebar+content, vertical top bar, centered content, three columns, equal
//! columns and justify space-between. `SPACE` advances, `R` restarts and `P`
//! toggles the 4-second autoplay; a destructive-red action badge is pinned to
//! the bottom-right corner via absolute positioning.
//!
//! Deviation from the TS source: the TS `Screen` container is rebuilt here as
//! plain header/body/footer panels, and theme-mode switching is not ported —
//! the Saha dark tokens are used directly.

use std::time::{Duration, Instant};

use crate::app::{App, KeyEvent};
use crate::types::ExampleApp;
use crate::widgets::prelude::*;

use bettertui_engine::event_bus::Key;
use bettertui_engine::protocol::Command;
use bettertui_engine::taffy::{
    AlignItems, FlexDirection, JustifyContent, LayoutProps, Position, RectValues, Sizing,
};
use bettertui_engine::text::TextAlign;
use bettertui_engine::tree::{BorderStyle, Color, Display, NodeId, Style};

/// Autoplay interval (TS `setTimeout(..., 4000)`).
const AUTOPLAY_INTERVAL: Duration = Duration::from_secs(4);

/// Demo titles and descriptions in playback order.
const DEMOS: &[(&str, &str)] = &[
    (
        "Horizontal Layout",
        "Sidebar on left, main content on right",
    ),
    ("Vertical Layout", "Top bar, main content fills the rest"),
    ("Centered Layout", "Content centered with margins"),
    (
        "Three Column",
        "Left sidebar, center content, right sidebar",
    ),
    ("Equal Columns", "Three equal-width columns"),
    ("Justify Space-Between", "justifyContent: space-between"),
];

/// Layout System example - Rust port of the vanilla-ts `layoutSystem.example.ts` module.
#[derive(Default)]
pub struct LayoutSystemExample {
    root: Option<NodeId>,
    body: Option<NodeId>,
    header_text: Option<NodeId>,
    footer_text: Option<NodeId>,
    sidebar: Option<NodeId>,
    sidebar_text: Option<NodeId>,
    main_content: Option<NodeId>,
    main_content_text: Option<NodeId>,
    right_sidebar: Option<NodeId>,
    right_sidebar_text: Option<NodeId>,
    absolute_box: Option<NodeId>,
    current: usize,
    autoplay: bool,
    deadline: Option<Instant>,
}

/// Factory used by the launcher and the standalone binary.
pub fn create() -> Box<dyn ExampleApp> {
    Box::new(LayoutSystemExample::default())
}

fn hex(hex: &str) -> Color {
    Color::parse(hex).unwrap_or_default()
}

/// Panel options with the TS `Box` default visibility applied.
fn vis(opts: PanelOpts) -> PanelOpts {
    PanelOpts {
        visible: true,
        ..opts
    }
}

/// Replaces a node's layout.
fn apply_layout(app: &mut App, node: NodeId, props: LayoutProps) {
    app.engine().set_layout(node, props);
}

/// Paint-only style update merged into the node's existing style.
fn style_bg(app: &mut App, node: NodeId, background: Color) {
    let mut style = Style::new();
    style.bg = Some(background);
    app.engine().set_style(node, style);
}

/// Rewrites a label's text and foreground color.
fn label(app: &mut App, node: Option<NodeId>, text: &str, color: Color) {
    let Some(node) = node else {
        return;
    };
    set_text(app, node, text);
    let mut style = Style::new();
    style.fg = Some(color);
    app.engine().set_style(node, style);
}

/// Shows or hides a node by removing it from layout (TS `visible`).
fn set_display(app: &mut App, node: NodeId, visible: bool) {
    let value = if visible {
        Display::Flex
    } else {
        Display::None
    };
    let _ = app
        .engine()
        .processor_mut()
        .process_single(Command::SetDisplay { id: node, value });
}

/// Body container layout: direction, alignment and justification.
fn body_layout(
    direction: FlexDirection,
    justify: JustifyContent,
    align: AlignItems,
) -> LayoutProps {
    LayoutProps {
        direction,
        justify,
        align,
        ..LayoutProps::default()
    }
}

/// Content panel layout: sizing, flex weights, minimums and the border gutter.
#[allow(clippy::too_many_arguments)]
fn panel_layout(
    width: Option<Sizing>,
    height: Option<Sizing>,
    grow: f32,
    shrink: f32,
    min_width: u16,
    min_height: u16,
    max_width: Option<Sizing>,
) -> LayoutProps {
    LayoutProps {
        direction: FlexDirection::Row,
        justify: JustifyContent::Center,
        align: AlignItems::Center,
        width,
        height,
        flex_grow: grow,
        flex_shrink: shrink,
        min_width: (min_width > 0).then(|| px(min_width)),
        min_height: (min_height > 0).then(|| px(min_height)),
        max_width,
        border: Some(RectValues {
            left: Some(1.0),
            right: Some(1.0),
            top: Some(1.0),
            bottom: Some(1.0),
        }),
        ..LayoutProps::default()
    }
}

/// Floor of a fraction of the terminal size (TS `Math.floor(w * f)`).
fn share(total: u16, fraction: f32) -> u16 {
    (f32::from(total) * fraction) as u16
}

/// Bordered, center-aligned content panel (TS sidebar/content boxes).
fn content_panel(
    app: &mut App,
    parent: NodeId,
    id: &'static str,
    title: &str,
    fallback: Color,
) -> NodeId {
    create_panel(
        app,
        parent,
        vis(PanelOpts::new()
            .id(id)
            .direction(FlexDirection::Row)
            .justify(JustifyContent::Center)
            .align(AlignItems::Center)
            .background(fallback)
            .border(
                BorderOpts::new(fallback)
                    .style(BorderStyle::Solid)
                    .title(title)
                    .title_align(TextAlign::Center),
            )),
    )
}

impl LayoutSystemExample {
    fn build(&mut self, app: &mut App) {
        let app_bg = hex("#0D1117");
        let header_bg = hex("#161B22");
        let header_border = hex("#27AD60");
        let header_fg = hex("#E6EDF3");
        let footer_bg = hex("#1C2128");
        let footer_fg = hex("#848D97");
        let footer_border = hex("#30363D");
        let fallback = hex("#1C2128");

        app.set_background_color(app_bg);

        let root = create_panel(
            app,
            app.root(),
            vis(PanelOpts::new()
                .id("layout-demo")
                .direction(FlexDirection::Column)
                .width(pct(100.0))
                .height(pct(100.0))
                .background(app_bg)),
        );

        let header = create_panel(
            app,
            root,
            vis(PanelOpts::new()
                .id("layout-header")
                .direction(FlexDirection::Row)
                .height(px(3))
                .shrink(0.0)
                .justify(JustifyContent::Center)
                .align(AlignItems::Center)
                .background(header_bg)
                .border(BorderOpts::new(header_border).style(BorderStyle::Solid))),
        );

        let header_text = create_text(
            app,
            header,
            &TextOpts {
                content: "LAYOUT DEMO".into(),
                fg: Some(header_fg),
                height: Some(1),
                flex_grow: Some(1.0),
                align: Some(TextAlign::Center),
                ..TextOpts::default()
            },
        );

        let body = create_panel(
            app,
            root,
            vis(PanelOpts::new()
                .id("layout-body")
                .direction(FlexDirection::Row)
                .grow(1.0)),
        );

        let footer = create_panel(
            app,
            root,
            vis(PanelOpts::new()
                .id("layout-footer")
                .direction(FlexDirection::Row)
                .height(px(3))
                .shrink(0.0)
                .justify(JustifyContent::Center)
                .align(AlignItems::Center)
                .background(footer_bg)
                .border(BorderOpts::new(footer_border).style(BorderStyle::Solid))),
        );

        let footer_text = create_text(
            app,
            footer,
            &TextOpts {
                fg: Some(footer_fg),
                height: Some(1),
                flex_grow: Some(1.0),
                align: Some(TextAlign::Center),
                ..TextOpts::default()
            },
        );

        let sidebar = content_panel(app, body, "sidebar", "SIDEBAR", fallback);
        let sidebar_text = create_text(
            app,
            sidebar,
            &TextOpts {
                content: "SIDEBAR".into(),
                fg: Some(header_fg),
                ..TextOpts::default()
            },
        );

        let main_content = content_panel(app, body, "main-content", "MAIN CONTENT", fallback);
        let main_content_text = create_text(
            app,
            main_content,
            &TextOpts {
                content: "MAIN CONTENT".into(),
                fg: Some(header_fg),
                ..TextOpts::default()
            },
        );

        let right_sidebar = content_panel(app, body, "right-sidebar", "RIGHT", fallback);
        let right_sidebar_text = create_text(
            app,
            right_sidebar,
            &TextOpts {
                content: "RIGHT".into(),
                fg: Some(header_fg),
                ..TextOpts::default()
            },
        );
        set_display(app, right_sidebar, false);

        let absolute_box = create_panel(
            app,
            app.root(),
            vis(PanelOpts {
                id: "absolute-positioned-box",
                background: Some(hex("#F85149")),
                border: Some(BorderOpts::new(hex("#FFFFFF")).style(BorderStyle::Solid)),
                z_index: 150,
                ..PanelOpts::new()
            }),
        );
        apply_layout(
            app,
            absolute_box,
            LayoutProps {
                position: Position::Absolute,
                direction: FlexDirection::Row,
                justify: JustifyContent::Center,
                align: AlignItems::Center,
                width: Some(px(16)),
                height: Some(px(3)),
                border: Some(RectValues {
                    left: Some(1.0),
                    right: Some(1.0),
                    top: Some(1.0),
                    bottom: Some(1.0),
                }),
                inset: Some(RectValues {
                    right: Some(1.0),
                    bottom: Some(1.0),
                    ..RectValues::default()
                }),
                ..LayoutProps::default()
            },
        );
        create_text(
            app,
            absolute_box,
            &TextOpts {
                content: "BOTTOM RIGHT".into(),
                fg: Some(hex("#FFFFFF")),
                flex_grow: Some(1.0),
                align: Some(TextAlign::Center),
                ..TextOpts::default()
            },
        );

        self.root = Some(root);
        self.body = Some(body);
        self.header_text = Some(header_text);
        self.footer_text = Some(footer_text);
        self.sidebar = Some(sidebar);
        self.sidebar_text = Some(sidebar_text);
        self.main_content = Some(main_content);
        self.main_content_text = Some(main_content_text);
        self.right_sidebar = Some(right_sidebar);
        self.right_sidebar_text = Some(right_sidebar_text);
        self.absolute_box = Some(absolute_box);
        self.current = 0;
        self.autoplay = true;
        self.deadline = Some(Instant::now() + AUTOPLAY_INTERVAL);
    }

    /// Applies demo `index`: body flex configuration, panel sizing, colors,
    /// titles and labels (TS `setup*Layout` functions).
    fn apply_demo(&mut self, app: &mut App, index: usize) {
        self.current = index % DEMOS.len();
        let width = app.width();
        let height = app.height();
        let (on_dark, on_bright) = (hex("#E6EDF3"), hex("#0D1117"));
        let (blue, green, amber) = (hex("#58A6FF"), hex("#3FB950"), hex("#D29922"));
        let (red, brand, slate) = (hex("#F85149"), hex("#27AD60"), hex("#1C2128"));

        let (Some(body), Some(sidebar), Some(main_content), Some(right_sidebar)) = (
            self.body,
            self.sidebar,
            self.main_content,
            self.right_sidebar,
        ) else {
            return;
        };

        match self.current {
            0 => {
                apply_layout(
                    app,
                    body,
                    body_layout(
                        FlexDirection::Row,
                        JustifyContent::FlexStart,
                        AlignItems::Stretch,
                    ),
                );
                set_display(app, sidebar, true);
                apply_layout(
                    app,
                    sidebar,
                    panel_layout(
                        Some(px(share(width, 0.2).max(15))),
                        None,
                        0.0,
                        0.0,
                        15,
                        0,
                        None,
                    ),
                );
                style_bg(app, sidebar, slate);
                set_text(app, sidebar, "SIDEBAR");
                label(app, self.sidebar_text, "LEFT SIDEBAR", on_dark);
                apply_layout(
                    app,
                    main_content,
                    panel_layout(None, None, 1.0, 1.0, 20, 0, None),
                );
                style_bg(app, main_content, amber);
                set_text(app, main_content, "CONTENT");
                label(app, self.main_content_text, "MAIN CONTENT", on_bright);
                set_display(app, right_sidebar, false);
            }
            1 => {
                apply_layout(
                    app,
                    body,
                    body_layout(
                        FlexDirection::Column,
                        JustifyContent::FlexStart,
                        AlignItems::Stretch,
                    ),
                );
                set_display(app, sidebar, true);
                let top_bar = share(height.saturating_sub(6), 0.2).max(3);
                apply_layout(
                    app,
                    sidebar,
                    panel_layout(None, Some(px(top_bar)), 0.0, 0.0, 0, 3, None),
                );
                style_bg(app, sidebar, green);
                set_text(app, sidebar, "TOP BAR");
                label(app, self.sidebar_text, "TOP BAR", on_dark);
                apply_layout(
                    app,
                    main_content,
                    panel_layout(None, None, 1.0, 1.0, 0, 5, None),
                );
                style_bg(app, main_content, amber);
                set_text(app, main_content, "CONTENT");
                label(app, self.main_content_text, "MAIN CONTENT", on_bright);
                set_display(app, right_sidebar, false);
            }
            2 => {
                apply_layout(
                    app,
                    body,
                    body_layout(
                        FlexDirection::Row,
                        JustifyContent::Center,
                        AlignItems::Stretch,
                    ),
                );
                set_display(app, sidebar, false);
                set_display(app, right_sidebar, false);
                apply_layout(
                    app,
                    main_content,
                    panel_layout(
                        Some(px(share(width, 0.6).max(30))),
                        None,
                        0.0,
                        0.0,
                        30,
                        0,
                        Some(px(share(width, 0.8))),
                    ),
                );
                style_bg(app, main_content, brand);
                set_text(app, main_content, "CENTERED");
                label(app, self.main_content_text, "CENTERED CONTENT", on_dark);
            }
            3 => {
                apply_layout(
                    app,
                    body,
                    body_layout(
                        FlexDirection::Row,
                        JustifyContent::FlexStart,
                        AlignItems::Stretch,
                    ),
                );
                let side = share(width, 0.15).max(12);
                set_display(app, sidebar, true);
                apply_layout(
                    app,
                    sidebar,
                    panel_layout(Some(px(side)), None, 0.0, 0.0, 12, 0, None),
                );
                style_bg(app, sidebar, red);
                set_text(app, sidebar, "LEFT");
                label(app, self.sidebar_text, "LEFT", on_dark);
                apply_layout(
                    app,
                    main_content,
                    panel_layout(None, None, 1.0, 1.0, 20, 0, None),
                );
                style_bg(app, main_content, green);
                set_text(app, main_content, "CENTER");
                label(app, self.main_content_text, "CENTER", on_dark);
                set_display(app, right_sidebar, true);
                apply_layout(
                    app,
                    right_sidebar,
                    panel_layout(Some(px(side)), None, 0.0, 0.0, 12, 0, None),
                );
                style_bg(app, right_sidebar, blue);
                set_text(app, right_sidebar, "RIGHT");
                label(app, self.right_sidebar_text, "RIGHT", on_dark);
            }
            4 => {
                apply_layout(
                    app,
                    body,
                    body_layout(
                        FlexDirection::Row,
                        JustifyContent::FlexStart,
                        AlignItems::Stretch,
                    ),
                );
                set_display(app, sidebar, true);
                apply_layout(app, sidebar, panel_layout(None, None, 1.0, 1.0, 0, 0, None));
                style_bg(app, sidebar, blue);
                set_text(app, sidebar, "LEFT");
                label(app, self.sidebar_text, "LEFT", on_dark);
                apply_layout(
                    app,
                    main_content,
                    panel_layout(None, None, 1.0, 1.0, 0, 0, None),
                );
                style_bg(app, main_content, amber);
                set_text(app, main_content, "CENTER");
                label(app, self.main_content_text, "CENTER", on_bright);
                set_display(app, right_sidebar, true);
                apply_layout(
                    app,
                    right_sidebar,
                    panel_layout(None, None, 1.0, 1.0, 0, 0, None),
                );
                style_bg(app, right_sidebar, green);
                set_text(app, right_sidebar, "RIGHT");
                label(app, self.right_sidebar_text, "RIGHT", on_dark);
            }
            _ => {
                apply_layout(
                    app,
                    body,
                    body_layout(
                        FlexDirection::Row,
                        JustifyContent::SpaceBetween,
                        AlignItems::Center,
                    ),
                );
                let side = share(width, 0.12).max(12);
                set_display(app, sidebar, true);
                apply_layout(
                    app,
                    sidebar,
                    panel_layout(Some(px(side)), None, 0.0, 0.0, 12, 0, None),
                );
                style_bg(app, sidebar, brand);
                set_text(app, sidebar, "SIDE");
                label(app, self.sidebar_text, "LEFT", on_dark);
                apply_layout(
                    app,
                    main_content,
                    panel_layout(None, None, 1.0, 1.0, 20, 0, None),
                );
                style_bg(app, main_content, amber);
                set_text(app, main_content, "MAIN");
                label(app, self.main_content_text, "CENTER", on_bright);
                set_display(app, right_sidebar, true);
                apply_layout(
                    app,
                    right_sidebar,
                    panel_layout(Some(px(side)), None, 0.0, 0.0, 12, 0, None),
                );
                style_bg(app, right_sidebar, blue);
                set_text(app, right_sidebar, "SIDE");
                label(app, self.right_sidebar_text, "RIGHT", on_dark);
            }
        }

        self.update_header(app);
        self.update_footer(app);
    }

    fn update_header(&self, app: &mut App) {
        let Some(node) = self.header_text else {
            return;
        };
        let (name, description) = DEMOS[self.current];
        let status = if self.autoplay { "AUTO" } else { "MANUAL" };
        let color = hex("#E6EDF3");
        set_text(
            app,
            node,
            encode_spans(&[
                Span::new(name).fg(color).bold(),
                Span::new(format!("  ({}/{})", self.current + 1, DEMOS.len()))
                    .fg(color)
                    .italic(),
                Span::new("  —  ").fg(color),
                Span::new(description).fg(color),
                Span::new(format!(" [{status}]")).fg(color),
            ]),
        );
    }

    fn update_footer(&self, app: &mut App) {
        let Some(node) = self.footer_text else {
            return;
        };
        let status = if self.autoplay { "ON" } else { "OFF" };
        set_text(
            app,
            node,
            format!("SPACE: next | R: restart | P: autoplay ({status})"),
        );
    }

    fn next_demo(&mut self, app: &mut App) {
        let index = (self.current + 1) % DEMOS.len();
        self.apply_demo(app, index);
        self.deadline = Some(Instant::now() + AUTOPLAY_INTERVAL);
    }
}

impl ExampleApp for LayoutSystemExample {
    fn run(&mut self, app: &mut App) {
        if self.root.is_some() {
            self.destroy(app);
        }
        self.build(app);
        self.apply_demo(app, 0);
    }

    fn destroy(&mut self, app: &mut App) {
        if let Some(root) = self.root.take() {
            app.engine().remove_node(root);
        }
        if let Some(node) = self.absolute_box.take() {
            app.engine().remove_node(node);
        }
        self.body = None;
        self.header_text = None;
        self.footer_text = None;
        self.sidebar = None;
        self.sidebar_text = None;
        self.main_content = None;
        self.main_content_text = None;
        self.right_sidebar = None;
        self.right_sidebar_text = None;
        self.current = 0;
        self.autoplay = true;
        self.deadline = None;
    }

    fn on_key(&mut self, app: &mut App, key: KeyEvent) -> bool {
        if self.root.is_none() {
            return false;
        }
        match key.key {
            Key::Character(' ') | Key::Space => {
                self.next_demo(app);
                true
            }
            Key::Character('r') | Key::Character('R') => {
                self.apply_demo(app, 0);
                self.deadline = Some(Instant::now() + AUTOPLAY_INTERVAL);
                true
            }
            Key::Character('p') | Key::Character('P') => {
                self.autoplay = !self.autoplay;
                self.deadline = self.autoplay.then_some(Instant::now() + AUTOPLAY_INTERVAL);
                self.update_header(app);
                self.update_footer(app);
                true
            }
            _ => false,
        }
    }

    fn on_tick(&mut self, app: &mut App) {
        if !self.autoplay {
            return;
        }
        if let Some(deadline) = self.deadline
            && Instant::now() >= deadline
        {
            self.next_demo(app);
        }
    }
}
