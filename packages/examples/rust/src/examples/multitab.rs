//! Multi-Tab demo — Rust port of `multitab.example.ts`.
//!
//! Header/footer chrome around a [`TabSelect`] bar and six switchable pages:
//! Typography (styled text rows, hue spectrum, animated gradient), Layouts
//! (four bordered boxes), Borders (border-style grid plus animated border
//! phase), Motion (bouncing traveler box), Alignment (title alignment
//! samples) and Controls (`t`/`r`/`b`/`l` border toggles).
//!
//! Deviations from the TS source: the `Screen` container is rebuilt as plain
//! header/body/footer panels, theme-mode switching is not ported (the dark
//! tokens are used directly), the engine border styles have no `thick`/`ascii`
//! variants (approximated with `Double`/`Solid`), and engine styles cannot
//! toggle individual border sides — the animated-border tab cycles the border
//! colour per phase and the Controls keys toggle the whole border instead.

use crate::app::{App, KeyEvent, is_ctrl_c};
use crate::types::ExampleApp;
use crate::widgets::prelude::*;

use bettertui_engine::event_bus::Key;
use bettertui_engine::protocol::Command;
use bettertui_engine::taffy::{
    AlignItems, FlexDirection, FlexWrap, JustifyContent, LayoutProps, Position, RectValues,
};
use bettertui_engine::text::TextAlign;
use bettertui_engine::tree::{BorderStyle, Color, Display, NodeId, Overflow, Style};

/// Tab titles in playback order (TS `TabController.addTab` order).
const TAB_TITLES: [&str; 6] = [
    "Typography",
    "Layouts",
    "Borders",
    "Motion",
    "Alignment",
    "Controls",
];

/// Index of the Controls page (hosts the `t`/`r`/`b`/`l` border toggles).
const CONTROLS_PAGE: usize = 5;

fn hex(value: &str) -> Color {
    Color::parse(value).unwrap_or_default()
}

/// Saha-dark tokens behind the TS `DemoTheme` (`buildTheme(DEFAULT_THEME_MODE)`).
#[derive(Clone)]
struct Theme {
    bg: Color,
    surface: Color,
    header_bg: Color,
    footer_bg: Color,
    footer_fg: Color,
    border: Color,
    border_highlight: Color,
    primary: Color,
    success: Color,
    warning: Color,
    danger: Color,
    info: Color,
    text: Color,
    text_muted: Color,
}

impl Theme {
    fn dark() -> Self {
        Self {
            bg: hex("#0D1117"),
            surface: hex("#161B22"),
            header_bg: hex("#161B22"),
            footer_bg: hex("#1C2128"),
            footer_fg: hex("#848D97"),
            border: hex("#30363D"),
            border_highlight: hex("#27AD60"),
            primary: hex("#27AD60"),
            success: hex("#3FB950"),
            warning: hex("#D29922"),
            danger: hex("#F85149"),
            info: hex("#58A6FF"),
            text: hex("#E6EDF3"),
            text_muted: hex("#848D97"),
        }
    }
}

fn hsv_to_rgb(h: f32, s: f32, v: f32) -> (u8, u8, u8) {
    let h = (((h % 360.0) + 360.0) % 360.0) / 60.0;
    let c = v * s;
    let x = c * (1.0 - (h % 2.0 - 1.0).abs());
    let (r, g, b) = match h as u32 {
        0 => (c, x, 0.0),
        1 => (x, c, 0.0),
        2 => (0.0, c, x),
        3 => (0.0, x, c),
        4 => (x, 0.0, c),
        _ => (c, 0.0, x),
    };
    let m = v - c;
    (
        ((r + m) * 255.0).round() as u8,
        ((g + m) * 255.0).round() as u8,
        ((b + m) * 255.0).round() as u8,
    )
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

/// Optional fixed size for [`banner_box`].
#[derive(Default, Clone, Copy)]
struct BoxSize {
    width: Option<u16>,
    height: Option<u16>,
}

impl BoxSize {
    fn wh(width: u16, height: u16) -> Self {
        Self {
            width: Some(width),
            height: Some(height),
        }
    }
}

/// Full spec for [`banner_box`]: identity, label, border and size.
struct BannerSpec {
    id: &'static str,
    title: &'static str,
    border_style: BorderStyle,
    border_color: Color,
    size: BoxSize,
}

/// Bordered, center-aligned box with an optional label child.
fn banner_box(app: &mut App, parent: NodeId, spec: BannerSpec, theme: &Theme) -> NodeId {
    let mut opts = PanelOpts {
        direction: Some(FlexDirection::Column),
        align: Some(AlignItems::Center),
        justify: Some(JustifyContent::Center),
        ..PanelOpts::new()
            .id(spec.id)
            .background(theme.surface)
            .border(
                BorderOpts::new(spec.border_color)
                    .style(spec.border_style)
                    .title(format!(" {} ", spec.title))
                    .title_align(TextAlign::Center),
            )
    };
    if let Some(height) = spec.size.height {
        opts = opts.height(px(height));
    }
    if let Some(width) = spec.size.width {
        opts = opts.width(px(width));
    }
    create_panel(app, parent, opts)
}

/// Multi-tab example - Rust port of the vanilla-ts `multitab.example.ts` module.
#[derive(Default)]
pub struct MultitabExample {
    root: Option<NodeId>,
    tab_bar: Option<TabSelect>,
    pages: [Option<NodeId>; 6],
    gradient_box: Option<NodeId>,
    gradient_text: Option<NodeId>,
    anim_box: Option<NodeId>,
    anim_text: Option<NodeId>,
    stage: Option<NodeId>,
    traveler: Option<NodeId>,
    demo_box: Option<NodeId>,
    theme: Option<Theme>,
    active: usize,
    border_on: bool,
    border_phase: usize,
    anim_x: f32,
    anim_y: f32,
    anim_vx: f32,
    anim_vy: f32,
}

/// Factory used by the launcher and the standalone binary.
pub fn create() -> Box<dyn ExampleApp> {
    Box::new(MultitabExample::default())
}

impl MultitabExample {
    fn build(&mut self, app: &mut App) {
        let theme = Theme::dark();
        self.theme = Some(theme.clone());
        self.active = 0;
        self.border_on = true;
        self.border_phase = 0;
        self.anim_x = 3.0;
        self.anim_y = 2.0;
        self.anim_vx = 15.0;
        self.anim_vy = 8.0;

        app.set_background_color(theme.bg);

        let root = create_panel(
            app,
            app.root(),
            PanelOpts::new()
                .id("multitab-screen")
                .direction(FlexDirection::Column)
                .width(pct(100.0))
                .height(pct(100.0))
                .background(theme.bg),
        );

        let header = create_panel(
            app,
            root,
            PanelOpts {
                direction: Some(FlexDirection::Row),
                align: Some(AlignItems::Center),
                ..PanelOpts::new()
                    .id("multitab-header")
                    .height(px(3))
                    .shrink(0.0)
                    .background(theme.header_bg)
                    .border(
                        BorderOpts::new(theme.border_highlight)
                            .style(BorderStyle::Double)
                            .title(" BetterTUI — Component Showcase ")
                            .title_align(TextAlign::Center),
                    )
            },
        );

        let _header_left = create_text(
            app,
            header,
            &TextOpts {
                content: encode_spans(&[Span::new("←/→").dim(), Span::new(" Navigate Tabs")]),
                fg: Some(theme.text_muted),
                flex_grow: Some(1.0),
                flex_shrink: Some(1.0),
                margin_left: 2,
                ..TextOpts::default()
            },
        );

        let _header_right = create_text(
            app,
            header,
            &TextOpts {
                content: encode_spans(&[Span::new("Ctrl+C").dim(), Span::new(" Exit")]),
                fg: Some(theme.text_muted),
                flex_grow: Some(0.0),
                flex_shrink: Some(0.0),
                align: Some(TextAlign::Right),
                margin_right: 2,
                ..TextOpts::default()
            },
        );

        let body = create_panel(
            app,
            root,
            PanelOpts::new()
                .id("multitab-body")
                .direction(FlexDirection::Column)
                .grow(1.0),
        );

        let footer = create_panel(
            app,
            root,
            PanelOpts {
                direction: Some(FlexDirection::Row),
                justify: Some(JustifyContent::Center),
                align: Some(AlignItems::Center),
                ..PanelOpts::new()
                    .id("multitab-footer")
                    .height(px(3))
                    .shrink(0.0)
                    .background(theme.footer_bg)
                    .border(BorderOpts::new(theme.border).style(BorderStyle::Solid))
            },
        );

        let footer_spans = [
            Span::new("●").fg(theme.primary),
            Span::new(" Multi-Tab Demo  "),
            Span::new("│").fg(theme.text_muted),
            Span::new("  "),
            Span::new("← →").dim(),
            Span::new(" navigate  "),
            Span::new("│").fg(theme.text_muted),
            Span::new("  "),
            Span::new("Ctrl+C").dim(),
            Span::new(" exit  "),
            Span::new("│ v1.0.0").fg(theme.text_muted),
        ];
        let _footer_text = create_text(
            app,
            footer,
            &TextOpts {
                content: encode_spans(&footer_spans),
                fg: Some(theme.footer_fg),
                flex_grow: Some(1.0),
                flex_shrink: Some(1.0),
                align: Some(TextAlign::Center),
                ..TextOpts::default()
            },
        );

        let tab_bar_panel = create_panel(
            app,
            body,
            PanelOpts::new()
                .id("tab-bar")
                .direction(FlexDirection::Row)
                .height(px(3))
                .shrink(0.0)
                .background(theme.surface),
        );
        let mut tab_bar = TabSelect::new(
            app,
            tab_bar_panel,
            TabSelectOpts {
                id: "tab-controller",
                tabs: TAB_TITLES
                    .iter()
                    .map(|title| (*title).to_string())
                    .collect(),
                selected_index: 0,
                colors: TabColors {
                    text: theme.text,
                    selected_text: theme.primary,
                    underline: theme.primary,
                },
            },
        );
        tab_bar.focus(app);
        self.tab_bar = Some(tab_bar);

        let pages_area = create_panel(
            app,
            body,
            PanelOpts::new()
                .id("tab-pages")
                .direction(FlexDirection::Column)
                .grow(1.0)
                .overflow(Overflow::Hidden),
        );

        let mut pages = [None; 6];
        pages[0] = {
            let page = create_panel(
                app,
                pages_area,
                PanelOpts::new()
                    .grow(1.0)
                    .direction(FlexDirection::Column)
                    .overflow(Overflow::Hidden),
            );
            self.build_typography(app, page, &theme);
            Some(page)
        };
        pages[1] = {
            let page = create_panel(
                app,
                pages_area,
                PanelOpts::new()
                    .grow(1.0)
                    .direction(FlexDirection::Column)
                    .overflow(Overflow::Hidden),
            );
            self.build_layouts(app, page, &theme);
            Some(page)
        };
        pages[2] = {
            let page = create_panel(
                app,
                pages_area,
                PanelOpts::new()
                    .grow(1.0)
                    .direction(FlexDirection::Column)
                    .overflow(Overflow::Hidden),
            );
            self.build_borders(app, page, &theme);
            Some(page)
        };
        pages[3] = {
            let page = create_panel(
                app,
                pages_area,
                PanelOpts::new()
                    .grow(1.0)
                    .direction(FlexDirection::Column)
                    .overflow(Overflow::Hidden),
            );
            self.build_motion(app, page, &theme);
            Some(page)
        };
        pages[4] = {
            let page = create_panel(
                app,
                pages_area,
                PanelOpts::new()
                    .grow(1.0)
                    .direction(FlexDirection::Column)
                    .overflow(Overflow::Hidden),
            );
            self.build_alignment(app, page, &theme);
            Some(page)
        };
        pages[5] = {
            let page = create_panel(
                app,
                pages_area,
                PanelOpts::new()
                    .grow(1.0)
                    .direction(FlexDirection::Column)
                    .overflow(Overflow::Hidden),
            );
            self.build_controls(app, page, &theme);
            Some(page)
        };

        for (index, page) in pages.iter().flatten().enumerate() {
            set_display(app, *page, index == 0);
        }
        self.pages = pages;
        self.root = Some(root);
    }

    fn build_typography(&mut self, app: &mut App, page: NodeId, theme: &Theme) {
        let content = create_panel(
            app,
            page,
            PanelOpts::new()
                .id("text-content")
                .direction(FlexDirection::Row)
                .grow(1.0)
                .shrink(1.0)
                .padding(2)
                .gap(2),
        );

        let attr_card = create_panel(
            app,
            content,
            PanelOpts::new()
                .id("attr-card")
                .direction(FlexDirection::Column)
                .grow(0.0)
                .shrink(0.0)
                .width(px(32))
                .padding(2)
                .gap(1)
                .background(theme.surface)
                .border(
                    BorderOpts::new(theme.border)
                        .style(BorderStyle::Dotted)
                        .title(" Text Styles ")
                        .title_align(TextAlign::Center),
                ),
        );

        type SpanStyler = fn(Span) -> Span;
        let styles: &[(&str, SpanStyler, &str)] = &[
            ("Bold", |span| span.bold(), "Bold weight"),
            ("Italic", |span| span.italic(), "Italic style"),
            ("Underline", |span| span.underline(), "Underlined"),
            ("Dim", |span| span.dim(), "Reduced opacity"),
            ("Bold+Italic", |span| span.italic().bold(), "Combined"),
        ];
        for (label, apply, desc) in styles {
            let row = create_panel(
                app,
                attr_card,
                PanelOpts {
                    direction: Some(FlexDirection::Row),
                    align: Some(AlignItems::Center),
                    ..PanelOpts::new().gap(2)
                },
            );
            let label_span = apply(Span::new(*label));
            let _label_text = create_text(
                app,
                row,
                &TextOpts {
                    content: encode_spans(&[label_span]),
                    fg: Some(theme.text),
                    ..TextOpts::default()
                },
            );
            let _desc_text = create_text(
                app,
                row,
                &TextOpts {
                    content: encode_spans(&[Span::new(*desc).dim()]),
                    fg: Some(theme.text_muted),
                    ..TextOpts::default()
                },
            );
        }

        let color_card = create_panel(
            app,
            content,
            PanelOpts::new()
                .id("color-card")
                .direction(FlexDirection::Column)
                .grow(1.0)
                .shrink(1.0)
                .padding(2)
                .gap(1)
                .background(theme.surface)
                .border(
                    BorderOpts::new(theme.border)
                        .style(BorderStyle::Dotted)
                        .title(" Color Palette / Gradient ")
                        .title_align(TextAlign::Center),
                ),
        );

        let mut spectrum = Vec::new();
        for i in 0..48 {
            let (r, g, b) = hsv_to_rgb(i as f32 / 48.0 * 360.0, 1.0, 1.0);
            spectrum.push(Span::new("█").fg(Color::rgb(r, g, b)));
        }
        let _spectrum_text = create_text(
            app,
            color_card,
            &TextOpts {
                content: encode_spans(&spectrum),
                height: Some(1),
                flex_shrink: Some(0.0),
                ..TextOpts::default()
            },
        );

        let gradient_box = create_panel(
            app,
            color_card,
            PanelOpts::new()
                .id("gradient-box")
                .grow(1.0)
                .shrink(1.0)
                .margin_top(1)
                .background(theme.bg)
                .overflow(Overflow::Hidden)
                .border(BorderOpts::new(theme.border).style(BorderStyle::Solid)),
        );
        let gradient_text =
            create_text(app, gradient_box, &TextOpts::new("").grow(1.0).shrink(1.0));

        self.gradient_box = Some(gradient_box);
        self.gradient_text = Some(gradient_text);
    }

    fn build_layouts(&mut self, app: &mut App, page: NodeId, theme: &Theme) {
        let content = create_panel(
            app,
            page,
            PanelOpts::new()
                .id("layout-content")
                .direction(FlexDirection::Row)
                .grow(1.0)
                .shrink(1.0)
                .padding(2)
                .gap(2),
        );

        let left_col = create_panel(
            app,
            content,
            PanelOpts::new()
                .id("layout-left")
                .direction(FlexDirection::Column)
                .grow(1.0)
                .shrink(1.0)
                .gap(1)
                .overflow(Overflow::Hidden),
        );
        let right_col = create_panel(
            app,
            content,
            PanelOpts::new()
                .id("layout-right")
                .direction(FlexDirection::Column)
                .grow(1.0)
                .shrink(1.0)
                .gap(1)
                .overflow(Overflow::Hidden),
        );

        let boxes: &[(&str, &str, BorderStyle, Color, bool)] = &[
            (
                "box1",
                "Single Border",
                BorderStyle::Solid,
                theme.border,
                false,
            ),
            (
                "box2",
                "Double Border",
                BorderStyle::Double,
                theme.primary,
                false,
            ),
            ("box3", "Rounded", BorderStyle::Dotted, theme.success, true),
            ("box4", "Thick", BorderStyle::Double, theme.warning, true),
        ];
        for (id, title, style, color, right) in boxes {
            let parent = if *right { right_col } else { left_col };
            let label = match *id {
                "box1" => "Classic",
                "box2" => "Elegant",
                "box3" => "Modern",
                _ => "Bold",
            };
            let bx = banner_box(
                app,
                parent,
                BannerSpec {
                    id,
                    title,
                    border_style: *style,
                    border_color: *color,
                    size: BoxSize {
                        width: None,
                        height: Some(8),
                    },
                },
                theme,
            );
            let _text = create_text(app, bx, &TextOpts::new(label).fg(theme.text));
        }
    }

    fn build_borders(&mut self, app: &mut App, page: NodeId, theme: &Theme) {
        let content = create_panel(
            app,
            page,
            PanelOpts::new()
                .id("border-content")
                .direction(FlexDirection::Column)
                .grow(1.0)
                .shrink(1.0)
                .padding(2)
                .gap(2),
        );

        let grid = create_panel(
            app,
            content,
            PanelOpts {
                direction: Some(FlexDirection::Row),
                wrap: Some(FlexWrap::Wrap),
                ..PanelOpts::new().id("border-grid").shrink(1.0).gap(2)
            },
        );

        let variants: &[(&str, &str, BorderStyle, Color)] = &[
            ("Single", "single", BorderStyle::Solid, theme.border),
            ("Double", "double", BorderStyle::Double, theme.primary),
            ("Rounded", "round", BorderStyle::Dotted, theme.success),
            ("Thick", "thick", BorderStyle::Double, theme.warning),
            ("ASCII", "ascii", BorderStyle::Solid, theme.info),
            ("Dashed", "dashed", BorderStyle::Dashed, theme.danger),
        ];
        for (title, id, style, color) in variants {
            let id = match *id {
                "single" => "single",
                "double" => "double",
                "round" => "round",
                "thick" => "thick",
                "ascii" => "ascii",
                _ => "dashed",
            };
            banner_box(
                app,
                grid,
                BannerSpec {
                    id,
                    title,
                    border_style: *style,
                    border_color: *color,
                    size: BoxSize::wh(14, 6),
                },
                theme,
            );
        }

        let anim_box = create_panel(
            app,
            content,
            PanelOpts {
                direction: Some(FlexDirection::Column),
                align: Some(AlignItems::Center),
                justify: Some(JustifyContent::Center),
                ..PanelOpts::new()
                    .id("border-anim-box")
                    .grow(1.0)
                    .shrink(1.0)
                    .background(theme.surface)
                    .border(
                        BorderOpts::new(theme.border_highlight)
                            .style(BorderStyle::Double)
                            .title(" Animated Borders ")
                            .title_align(TextAlign::Center),
                    )
            },
        );
        let anim_text = create_text(
            app,
            anim_box,
            &TextOpts::new("Phase: 1/8").fg(theme.text_muted),
        );

        self.anim_box = Some(anim_box);
        self.anim_text = Some(anim_text);
    }

    fn build_motion(&mut self, app: &mut App, page: NodeId, theme: &Theme) {
        let content = create_panel(
            app,
            page,
            PanelOpts::new()
                .id("anim-content")
                .direction(FlexDirection::Column)
                .grow(1.0)
                .shrink(1.0)
                .padding(2)
                .gap(2),
        );

        let stage = create_panel(
            app,
            content,
            PanelOpts::new()
                .id("anim-stage")
                .grow(1.0)
                .shrink(1.0)
                .background(theme.surface)
                .overflow(Overflow::Hidden)
                .border(BorderOpts::new(theme.border).style(BorderStyle::Dotted)),
        );

        let traveler = create_panel(
            app,
            stage,
            PanelOpts::new()
                .id("traveler")
                .direction(FlexDirection::Column)
                .background(theme.primary)
                .border(BorderOpts::new(theme.border_highlight).style(BorderStyle::Dotted)),
        );
        app.engine().set_layout(
            traveler,
            LayoutProps {
                position: Position::Absolute,
                direction: FlexDirection::Column,
                justify: JustifyContent::Center,
                align: AlignItems::Center,
                width: Some(px(22)),
                height: Some(px(5)),
                inset: Some(RectValues {
                    left: Some(3.0),
                    top: Some(2.0),
                    right: None,
                    bottom: None,
                }),
                border: Some(RectValues {
                    left: Some(1.0),
                    right: Some(1.0),
                    top: Some(1.0),
                    bottom: Some(1.0),
                }),
                ..LayoutProps::default()
            },
        );

        let _traveler_text = create_text(
            app,
            traveler,
            &TextOpts {
                content: encode_spans(&[Span::new("Moving Box").bold()]),
                fg: Some(theme.bg),
                ..TextOpts::default()
            },
        );

        self.stage = Some(stage);
        self.traveler = Some(traveler);
    }

    fn build_alignment(&mut self, app: &mut App, page: NodeId, theme: &Theme) {
        let content = create_panel(
            app,
            page,
            PanelOpts {
                direction: Some(FlexDirection::Column),
                flex_grow: Some(1.0),
                align: Some(AlignItems::Center),
                justify: Some(JustifyContent::Center),
                ..PanelOpts::new()
                    .id("align-content")
                    .shrink(1.0)
                    .padding(2)
                    .gap(2)
            },
        );

        let _hint = create_text(
            app,
            content,
            &TextOpts {
                content: encode_spans(&[
                    Span::new("Title alignment options for bordered boxes:").fg(theme.text_muted)
                ]),
                fg: Some(theme.text_muted),
                ..TextOpts::default()
            },
        );

        let row = create_panel(
            app,
            content,
            PanelOpts {
                direction: Some(FlexDirection::Row),
                ..PanelOpts::new().gap(2).margin_top(1)
            },
        );

        let alignments: &[(&str, TextAlign, Color)] = &[
            ("Left", TextAlign::Left, theme.danger),
            ("Center", TextAlign::Center, theme.success),
            ("Right", TextAlign::Right, theme.info),
        ];
        for (title, align, color) in alignments {
            let bx = create_panel(
                app,
                row,
                PanelOpts {
                    direction: Some(FlexDirection::Column),
                    align: Some(AlignItems::Center),
                    justify: Some(JustifyContent::Center),
                    ..PanelOpts::new()
                        .width(px(20))
                        .height(px(5))
                        .background(theme.surface)
                        .border(
                            BorderOpts::new(*color)
                                .style(BorderStyle::Dotted)
                                .title(format!(" {title} "))
                                .title_align(*align),
                        )
                },
            );
            let _ = bx;
        }
    }

    fn build_controls(&mut self, app: &mut App, page: NodeId, theme: &Theme) {
        let content = create_panel(
            app,
            page,
            PanelOpts::new()
                .id("ctrl-content")
                .direction(FlexDirection::Row)
                .grow(1.0)
                .shrink(1.0)
                .padding(2)
                .gap(2),
        );

        let preview_col = create_panel(
            app,
            content,
            PanelOpts::new()
                .id("preview-col")
                .direction(FlexDirection::Column)
                .grow(1.0)
                .shrink(1.0)
                .gap(1),
        );

        let demo_box = create_panel(
            app,
            preview_col,
            PanelOpts {
                direction: Some(FlexDirection::Column),
                align: Some(AlignItems::Center),
                justify: Some(JustifyContent::Center),
                ..PanelOpts::new()
                    .id("demo-box")
                    .grow(1.0)
                    .background(theme.surface)
                    .border(BorderOpts::new(theme.border_highlight).style(BorderStyle::Double))
            },
        );
        let _demo_text = create_text(
            app,
            demo_box,
            &TextOpts {
                content: encode_spans(&[Span::new("Border Demo").fg(theme.text)]),
                ..TextOpts::default()
            },
        );

        let ctrl_col = create_panel(
            app,
            content,
            PanelOpts::new()
                .id("ctrl-col")
                .direction(FlexDirection::Column)
                .grow(0.0)
                .shrink(0.0)
                .width(px(28))
                .gap(1)
                .padding(1)
                .background(theme.surface)
                .border(
                    BorderOpts::new(theme.border)
                        .style(BorderStyle::Dotted)
                        .title(" Keyboard Controls ")
                        .title_align(TextAlign::Center),
                ),
        );

        let controls: &[(char, &str)] = &[
            ('T', "Toggle top border"),
            ('R', "Toggle right border"),
            ('B', "Toggle bottom border"),
            ('L', "Toggle left border"),
        ];
        for (key, desc) in controls {
            let line = create_panel(
                app,
                ctrl_col,
                PanelOpts {
                    direction: Some(FlexDirection::Row),
                    align: Some(AlignItems::Center),
                    ..PanelOpts::new().gap(2)
                },
            );
            let _key_label = create_text(
                app,
                line,
                &TextOpts {
                    content: encode_spans(&[Span::new(key.to_string()).fg(theme.primary).bold()]),
                    ..TextOpts::default()
                },
            );
            let _desc_text = create_text(app, line, &TextOpts::new(*desc).fg(theme.text_muted));
        }

        self.demo_box = Some(demo_box);
    }

    fn show_page(&mut self, app: &mut App, index: usize) {
        for (position, page) in self.pages.iter().flatten().enumerate() {
            set_display(app, *page, position == index);
        }
        self.active = index;
        app.request_render();
    }

    fn toggle_border(&mut self, app: &mut App) {
        let Some(theme) = &self.theme else {
            return;
        };
        let Some(demo_box) = self.demo_box else {
            return;
        };
        self.border_on = !self.border_on;
        let style = if self.border_on {
            Style::new().border(BorderStyle::Double, theme.border_highlight)
        } else {
            Style::new().border(BorderStyle::None, theme.border_highlight)
        };
        app.engine().set_style(demo_box, style);
        app.request_render();
    }

    fn tick_gradient(&mut self, app: &mut App) {
        let (Some(box_node), Some(text_node)) = (self.gradient_box, self.gradient_text) else {
            return;
        };
        let (cols, rows) = app
            .layout_of(box_node)
            .map(|layout| {
                (
                    usize::from(layout.content_width).clamp(4, 200),
                    usize::from(layout.content_height).clamp(1, 24),
                )
            })
            .unwrap_or((34, 1));
        let hue_offset = app.elapsed().as_millis() as f32 * 0.06 % 360.0;

        let mut spans = Vec::with_capacity(cols * rows + rows);
        for y in 0..rows {
            let sat = 0.3 + 0.7 * (y as f32 / (rows - 1).max(1) as f32);
            for x in 0..cols {
                let hue = (x as f32 / cols as f32 * 360.0 + hue_offset) % 360.0;
                let (r, g, b) = hsv_to_rgb(hue, sat, 1.0);
                spans.push(Span::new("█").fg(Color::rgb(r, g, b)));
            }
            if y + 1 < rows {
                spans.push(Span::new("\n"));
            }
        }
        set_text(app, text_node, encode_spans(&spans));
    }

    fn tick_border_phase(&mut self, app: &mut App) {
        let (Some(box_node), Some(text_node)) = (self.anim_box, self.anim_text) else {
            return;
        };
        let phase = (app.elapsed().as_secs() % 8) as usize;
        if phase == self.border_phase {
            return;
        }
        self.border_phase = phase;
        let Some(theme) = &self.theme else {
            return;
        };
        let colors = [
            theme.border_highlight,
            theme.primary,
            theme.success,
            theme.warning,
            theme.info,
            theme.danger,
            theme.text,
            theme.border,
        ];
        set_panel_border_color(app, box_node, colors[phase]);
        set_text(app, text_node, format!("Phase: {}/8", phase + 1));
    }

    fn tick_motion(&mut self, app: &mut App) {
        let (Some(stage), Some(traveler)) = (self.stage, self.traveler) else {
            return;
        };
        let Some(layout) = app.absolute_layout_of(stage) else {
            return;
        };
        let inner_w = f32::from(layout.content_width);
        let inner_h = f32::from(layout.content_height);
        let max_x = (inner_w - 22.0).max(0.0);
        let max_y = (inner_h - 5.0).max(0.0);

        let delta = (1.0_f32 / 30.0).min(0.05);
        self.anim_x += self.anim_vx * delta;
        self.anim_y += self.anim_vy * delta;

        if self.anim_x >= max_x {
            self.anim_x = max_x;
            self.anim_vx = -self.anim_vx.abs();
        } else if self.anim_x <= 0.0 {
            self.anim_x = 0.0;
            self.anim_vx = self.anim_vx.abs();
        }
        if self.anim_y >= max_y {
            self.anim_y = max_y;
            self.anim_vy = -self.anim_vy.abs();
        } else if self.anim_y <= 0.0 {
            self.anim_y = 0.0;
            self.anim_vy = self.anim_vy.abs();
        }

        app.engine().set_layout(
            traveler,
            LayoutProps {
                position: Position::Absolute,
                direction: FlexDirection::Column,
                justify: JustifyContent::Center,
                align: AlignItems::Center,
                width: Some(px(22)),
                height: Some(px(5)),
                inset: Some(RectValues {
                    left: Some(self.anim_x.round()),
                    top: Some(self.anim_y.round()),
                    right: None,
                    bottom: None,
                }),
                border: Some(RectValues {
                    left: Some(1.0),
                    right: Some(1.0),
                    top: Some(1.0),
                    bottom: Some(1.0),
                }),
                ..LayoutProps::default()
            },
        );

        let hue = (app.elapsed().as_millis() / 200) % 360;
        let (r, g, b) = hsv_to_rgb(hue as f32, 0.8, 1.0);
        let mut style = Style::new();
        style.bg = Some(Color::rgb(r, g, b));
        app.engine().set_style(traveler, style);
        app.request_render();
    }
}

impl ExampleApp for MultitabExample {
    fn run(&mut self, app: &mut App) {
        if self.root.is_some() {
            self.destroy(app);
        }
        self.build(app);
    }

    fn destroy(&mut self, app: &mut App) {
        if let Some(root) = self.root.take() {
            app.engine().remove_node(root);
        }
        self.tab_bar = None;
        self.pages = [None; 6];
        self.gradient_box = None;
        self.gradient_text = None;
        self.anim_box = None;
        self.anim_text = None;
        self.stage = None;
        self.traveler = None;
        self.demo_box = None;
        self.theme = None;
        self.active = 0;
        self.border_on = true;
        self.border_phase = 0;
        self.anim_x = 3.0;
        self.anim_y = 2.0;
        self.anim_vx = 15.0;
        self.anim_vy = 8.0;
    }

    fn on_key(&mut self, app: &mut App, key: KeyEvent) -> bool {
        if is_ctrl_c(&key) {
            app.quit();
            return true;
        }
        if self.root.is_none() {
            return false;
        }

        let consumed = self
            .tab_bar
            .as_mut()
            .is_some_and(|bar| bar.on_key(app, key.clone()));
        if consumed {
            let index = self
                .tab_bar
                .as_ref()
                .map_or(self.active, TabSelect::selected_index);
            if index != self.active {
                self.show_page(app, index);
            }
            return true;
        }

        if self.active == CONTROLS_PAGE {
            match key.key {
                Key::Character('t')
                | Key::Character('T')
                | Key::Character('r')
                | Key::Character('R')
                | Key::Character('b')
                | Key::Character('B')
                | Key::Character('l')
                | Key::Character('L') => {
                    self.toggle_border(app);
                    return true;
                }
                _ => {}
            }
        }
        false
    }

    fn on_tick(&mut self, app: &mut App) {
        if self.root.is_none() {
            return;
        }
        match self.active {
            0 => self.tick_gradient(app),
            2 => self.tick_border_phase(app),
            3 => self.tick_motion(app),
            _ => {}
        }
    }
}
