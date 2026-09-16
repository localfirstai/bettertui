//! Input & Select layout demo — Rust port of `inputSelectLayout.example.ts`.
//!
//! A full-page composition exercise: a header badge, two bordered
//! [`SelectList`] panels (color / size) sharing a flexible row, a live preview
//! panel, a length-limited text input with a counter label, and a footer hint
//! bar. `Tab`/`Shift+Tab` rotates focus across the three widgets; focus is
//! reflected in the focused border colors and the header badge. Selections
//! and typing update the preview live.
//!
//! Deviations from the TS source: mouse click/scroll focus routing is not
//! ported (the Rust app dispatches keys only), the TS explicit `Select`
//! height workaround becomes kit `visible_rows` sizing, and per-side padding
//! is approximated with text margins because the kit only offers uniform
//! panel padding.

use crate::app::{App, KeyEvent};
use crate::types::ExampleApp;
use crate::widgets::prelude::*;

use bettertui_engine::event_bus::Key;
use bettertui_engine::protocol::Command;
use bettertui_engine::taffy::{FlexDirection, Sizing};
use bettertui_engine::text::TextAlign;
use bettertui_engine::tree::{BorderStyle, Color, NodeId, Overflow};

/// Total outer height of the header panel (border included).
const HEADER_HEIGHT: u16 = 3;
/// Outer height used by the select-height math (preview is content-sized).
const PREVIEW_HEIGHT: u16 = 4;
/// Total outer height of the input container panel (border included).
const INPUT_CONTAINER_HEIGHT: u16 = 6;
/// Total outer height of the footer panel (border included).
const FOOTER_HEIGHT: u16 = 3;

/// Input & Select Layout example - Rust port of the vanilla-ts `inputSelectLayout.example.ts` module.
#[derive(Default)]
pub struct InputSelectLayoutExample {
    root: Option<NodeId>,
    header_title: Option<NodeId>,
    color_box: Option<NodeId>,
    size_box: Option<NodeId>,
    input_wrapper: Option<NodeId>,
    preview_text: Option<NodeId>,
    input_label: Option<NodeId>,
    footer_text: Option<NodeId>,
    color_select: Option<SelectList>,
    size_select: Option<SelectList>,
    text_input: Option<InputField>,
    focus_index: usize,
}

/// Factory used by the launcher and the standalone binary.
pub fn create() -> Box<dyn ExampleApp> {
    Box::new(InputSelectLayoutExample::default())
}

fn hex(hex: &str) -> Color {
    Color::parse(hex).unwrap_or_default()
}

/// Marks a node as clipped at its bounds (TS `overflow: "hidden"`).
fn clip(app: &mut App, node: NodeId) {
    let _ = app
        .engine()
        .processor_mut()
        .process_single(Command::SetOverflow {
            id: node,
            value: Overflow::Hidden,
        });
}

/// Panel options with the TS `Box` default visibility applied.
fn vis(opts: PanelOpts) -> PanelOpts {
    PanelOpts {
        visible: true,
        ..opts
    }
}

/// Visible rows available to the select lists (TS `calcSelectHeight`).
fn select_rows(app: &App) -> usize {
    let fixed = HEADER_HEIGHT + PREVIEW_HEIGHT + INPUT_CONTAINER_HEIGHT + FOOTER_HEIGHT;
    app.height().saturating_sub(fixed + 2).max(4) as usize
}

fn color_options() -> Vec<SelectOption> {
    vec![
        SelectOption::new("Crimson", "Bold, passionate red — #dc2626", "#dc2626"),
        SelectOption::new("Sapphire", "Deep professional blue — #2563eb", "#2563eb"),
        SelectOption::new("Emerald", "Fresh natural green — #059669", "#059669"),
        SelectOption::new("Amber", "Warm energetic gold — #d97706", "#d97706"),
        SelectOption::new("Violet", "Creative regal purple — #7c3aed", "#7c3aed"),
        SelectOption::new("Coral", "Friendly vivid orange — #ea580c", "#ea580c"),
        SelectOption::new("Rose", "Soft romantic pink — #db2777", "#db2777"),
        SelectOption::new("Teal", "Calm oceanic cyan — #0891b2", "#0891b2"),
        SelectOption::new("Slate", "Neutral cool grey — #475569", "#475569"),
        SelectOption::new("Lime", "Vibrant electric green — #65a30d", "#65a30d"),
    ]
}

fn size_options() -> Vec<SelectOption> {
    vec![
        SelectOption::new("Tiny", "Compact: 8px — dense dashboards", "8"),
        SelectOption::new("Small", "Readable: 10px — secondary content", "10"),
        SelectOption::new("Regular", "Standard: 12px — default body", "12"),
        SelectOption::new("Medium", "Comfortable: 14px — body copy", "14"),
        SelectOption::new("Large", "Prominent: 16px — headlines", "16"),
        SelectOption::new("XL", "Display: 20px — section headings", "20"),
        SelectOption::new("XXL", "Hero: 24px — major titles", "24"),
    ]
}

impl InputSelectLayoutExample {
    fn build(&mut self, app: &mut App) {
        app.set_background_color(hex("#0a0f1e"));

        let container = create_panel(
            app,
            app.root(),
            vis(PanelOpts::new()
                .id("isl-root")
                .direction(FlexDirection::Column)),
        );

        let header = create_panel(
            app,
            container,
            vis(PanelOpts::new()
                .id("isl-header")
                .height(px(HEADER_HEIGHT))
                .shrink(0.0)
                .background(hex("#1e3a5f"))
                .border(BorderOpts::new(hex("#2563eb")).style(BorderStyle::Solid))),
        );
        clip(app, header);

        let header_title = create_text(
            app,
            header,
            &TextOpts {
                fg: Some(hex("#ffffff")),
                height: Some(1),
                flex_grow: Some(1.0),
                margin_left: 1,
                ..TextOpts::default()
            },
        );

        let select_area = create_panel(
            app,
            container,
            vis(PanelOpts::new()
                .id("isl-select-area")
                .direction(FlexDirection::Row)
                .grow(1.0)
                .min_height(8)),
        );
        clip(app, select_area);

        let color_box = create_panel(
            app,
            select_area,
            vis(PanelOpts::new()
                .id("isl-color-select-box")
                .direction(FlexDirection::Column)
                .grow(1.0)
                .background(hex("#0a0f1e"))
                .border(
                    BorderOpts::new(hex("#334155"))
                        .style(BorderStyle::Dotted)
                        .title(" Color ")
                        .title_align(TextAlign::Center),
                )),
        );
        clip(app, color_box);

        let color_select = SelectList::new(
            app,
            color_box,
            SelectOpts {
                id: "isl-color-select",
                options: color_options(),
                selected_index: 0,
                visible_rows: select_rows(app),
                show_description: true,
                show_scroll_indicator: true,
                wrap_selection: true,
                fast_scroll_step: 3,
                colors: SelectColors {
                    text: hex("#94a3b8"),
                    focused_text: hex("#e2e8f0"),
                    selected_text: hex("#ffffff"),
                    selected_background: hex("#1d4ed8"),
                    description: hex("#475569"),
                    selected_description: hex("#93c5fd"),
                    scroll_track: hex("#1e293b"),
                    scroll_thumb: hex("#475569"),
                },
            },
        );

        let size_box = create_panel(
            app,
            select_area,
            vis(PanelOpts::new()
                .id("isl-size-select-box")
                .direction(FlexDirection::Column)
                .grow(1.0)
                .background(hex("#0a0f1e"))
                .border(
                    BorderOpts::new(hex("#334155"))
                        .style(BorderStyle::Dotted)
                        .title(" Size ")
                        .title_align(TextAlign::Center),
                )),
        );
        clip(app, size_box);

        let size_select = SelectList::new(
            app,
            size_box,
            SelectOpts {
                id: "isl-size-select",
                options: size_options(),
                selected_index: 0,
                visible_rows: select_rows(app),
                show_description: true,
                show_scroll_indicator: true,
                wrap_selection: false,
                fast_scroll_step: 3,
                colors: SelectColors {
                    text: hex("#94a3b8"),
                    focused_text: hex("#e2e8f0"),
                    selected_text: hex("#ffffff"),
                    selected_background: hex("#065f46"),
                    description: hex("#475569"),
                    selected_description: hex("#6ee7b7"),
                    scroll_track: hex("#1e293b"),
                    scroll_thumb: hex("#475569"),
                },
            },
        );

        let preview_box = create_panel(
            app,
            container,
            vis(PanelOpts::new()
                .id("isl-preview-box")
                .shrink(0.0)
                .background(hex("#0d1525"))
                .border(
                    BorderOpts::new(hex("#1e293b"))
                        .style(BorderStyle::Solid)
                        .title(" Preview ")
                        .title_align(TextAlign::Left),
                )),
        );
        clip(app, preview_box);

        let preview_text = create_text(
            app,
            preview_box,
            &TextOpts {
                fg: Some(hex("#e2e8f0")),
                flex_grow: Some(1.0),
                ..TextOpts::default()
            },
        );

        let input_container = create_panel(
            app,
            container,
            vis(PanelOpts::new()
                .id("isl-input-container")
                .direction(FlexDirection::Column)
                .height(px(INPUT_CONTAINER_HEIGHT))
                .shrink(0.0)
                .background(hex("#060d1a"))
                .border(
                    BorderOpts::new(hex("#1e293b"))
                        .style(BorderStyle::Solid)
                        .title(" Text Input ")
                        .title_align(TextAlign::Left),
                )),
        );
        clip(app, input_container);

        let input_label = create_text(
            app,
            input_container,
            &TextOpts {
                content: "  Enter text:".into(),
                fg: Some(hex("#94a3b8")),
                height: Some(1),
                ..TextOpts::default()
            },
        );

        let input_wrapper = create_panel(
            app,
            input_container,
            vis(PanelOpts::new()
                .id("isl-input-wrapper")
                .height(px(3))
                .shrink(0.0)
                .margin_left(1)
                .margin_right(1)
                .border(BorderOpts::new(hex("#334155")).style(BorderStyle::Dotted))),
        );
        clip(app, input_wrapper);

        let text_input = InputField::new(
            app,
            input_wrapper,
            InputOpts {
                id: "isl-text-input",
                placeholder: "Type something and watch the preview update…".into(),
                placeholder_color: hex("#334155"),
                text_color: hex("#e2e8f0"),
                focused_text_color: hex("#ffffff"),
                cursor_color: hex("#facc15"),
                show_cursor: true,
                mask: None,
                max_length: Some(80),
                width: Some(Sizing::Percent(1.0)),
                height: 1,
            },
        );

        let footer = create_panel(
            app,
            container,
            vis(PanelOpts::new()
                .id("isl-footer")
                .height(px(FOOTER_HEIGHT))
                .shrink(0.0)
                .background(hex("#0f172a"))
                .border(BorderOpts::new(hex("#1e293b")).style(BorderStyle::Solid))),
        );
        clip(app, footer);

        let footer_text = create_text(
            app,
            footer,
            &TextOpts {
                fg: Some(hex("#64748b")),
                height: Some(1),
                flex_grow: Some(1.0),
                margin_left: 1,
                ..TextOpts::default()
            },
        );
        set_text(
            app,
            footer_text,
            encode_spans(&[
                Span::new("TAB").fg(hex("#64748b")),
                Span::new(" next  "),
                Span::new("SHIFT+TAB").fg(hex("#64748b")),
                Span::new(" prev  "),
                Span::new("↑↓/jk").fg(hex("#64748b")),
                Span::new(" navigate  "),
                Span::new("ENTER").fg(hex("#64748b")),
                Span::new(" select  "),
                Span::new("MOUSE").fg(hex("#64748b")),
                Span::new(" click·scroll  "),
                Span::new("ESC").fg(hex("#64748b")),
                Span::new(" back"),
            ]),
        );

        self.root = Some(container);
        self.header_title = Some(header_title);
        self.color_box = Some(color_box);
        self.size_box = Some(size_box);
        self.input_wrapper = Some(input_wrapper);
        self.preview_text = Some(preview_text);
        self.input_label = Some(input_label);
        self.footer_text = Some(footer_text);
        self.color_select = Some(color_select);
        self.size_select = Some(size_select);
        self.text_input = Some(text_input);
        self.focus_index = 0;
    }

    /// Restores every base border color and blurs the three widgets.
    fn blur_all(&mut self, app: &mut App) {
        if let Some(node) = self.color_box {
            set_panel_border_color(app, node, hex("#334155"));
        }
        if let Some(node) = self.size_box {
            set_panel_border_color(app, node, hex("#334155"));
        }
        if let Some(node) = self.input_wrapper {
            set_panel_border_color(app, node, hex("#334155"));
        }
        if let Some(list) = self.color_select.as_mut() {
            list.blur(app);
        }
        if let Some(list) = self.size_select.as_mut() {
            list.blur(app);
        }
        if let Some(input) = self.text_input.as_mut() {
            input.blur(app);
        }
    }

    /// Moves keyboard focus to `index` (wraps) and refreshes the header badge.
    fn focus_index(&mut self, app: &mut App, index: usize) {
        self.blur_all(app);
        self.focus_index = index % 3;
        match self.focus_index {
            0 => {
                if let Some(node) = self.color_box {
                    set_panel_border_color(app, node, hex("#3b82f6"));
                }
                if let Some(list) = self.color_select.as_mut() {
                    list.focus(app);
                }
            }
            1 => {
                if let Some(node) = self.size_box {
                    set_panel_border_color(app, node, hex("#059669"));
                }
                if let Some(list) = self.size_select.as_mut() {
                    list.focus(app);
                }
            }
            _ => {
                if let Some(node) = self.input_wrapper {
                    set_panel_border_color(app, node, hex("#facc15"));
                }
                if let Some(input) = self.text_input.as_mut() {
                    input.focus(app);
                }
            }
        }
        self.update_header(app);
    }

    fn update_header(&self, app: &mut App) {
        let Some(node) = self.header_title else {
            return;
        };
        let focus_name = match self.focus_index {
            0 => "Color Select",
            1 => "Size Select",
            _ => "Text Input",
        };
        set_text(
            app,
            node,
            encode_spans(&[
                Span::new(" INPUT & SELECT LAYOUT")
                    .fg(hex("#ffffff"))
                    .bold(),
                Span::new("   "),
                Span::new("focus:").fg(hex("#94a3b8")),
                Span::new(" "),
                Span::new(focus_name).fg(hex("#38bdf8")),
            ]),
        );
    }

    fn update_preview(&self, app: &mut App) {
        let Some(node) = self.preview_text else {
            return;
        };
        let color = self
            .color_select
            .as_ref()
            .and_then(SelectList::selected_option)
            .cloned();
        let size = self
            .size_select
            .as_ref()
            .and_then(SelectList::selected_option)
            .cloned();
        let text = self
            .text_input
            .as_ref()
            .map(|input| input.value().trim().to_string())
            .unwrap_or_default();

        let color_hex = color
            .as_ref()
            .map(|option| option.value.clone())
            .unwrap_or_else(|| "#e2e8f0".into());
        let color_name = color
            .map(|option| option.name)
            .unwrap_or_else(|| "—".into());
        let size_name = size
            .as_ref()
            .map(|option| option.name.clone())
            .unwrap_or_else(|| "—".into());
        let size_px = size
            .map(|option| option.value)
            .unwrap_or_else(|| "12".into());
        let sample = if text.is_empty() {
            "Type something below to see it styled here…".to_string()
        } else {
            text
        };

        set_text(
            app,
            node,
            encode_spans(&[
                Span::new(" "),
                Span::new("Preview |").fg(hex("#475569")),
                Span::new(" "),
                Span::new("color:").fg(hex("#64748b")),
                Span::new(" "),
                Span::new(color_name).fg(hex(&color_hex)),
                Span::new(format!(" ({color_hex})")).fg(hex("#475569")),
                Span::new("   "),
                Span::new("size:").fg(hex("#64748b")),
                Span::new(" "),
                Span::new(size_name).fg(hex("#facc15")),
                Span::new(format!(" ({size_px}px)")).fg(hex("#475569")),
                Span::new("\n"),
                Span::new(sample).fg(hex(&color_hex)).bold(),
            ]),
        );
    }

    fn update_input_label(&self, app: &mut App) {
        let Some(node) = self.input_label else {
            return;
        };
        let value = self
            .text_input
            .as_ref()
            .map(|input| input.value().to_string())
            .unwrap_or_default();
        if value.is_empty() {
            set_text(app, node, "  Enter text:");
            return;
        }
        let len = value.chars().count();
        let remaining = 80usize.saturating_sub(len);
        let filled = ((len as f32 / 80.0) * 20.0).round() as usize;
        let bar = "█".repeat(filled);
        let empty = "░".repeat(20usize.saturating_sub(filled));
        let remaining_color = if remaining > 0 { "#64748b" } else { "#ef4444" };
        set_text(
            app,
            node,
            encode_spans(&[
                Span::new("  "),
                Span::new("Enter text:").fg(hex("#94a3b8")),
                Span::new("  "),
                Span::new(format!("{len}/80")).fg(hex("#22d3ee")),
                Span::new("  "),
                Span::new(bar).fg(hex("#3b82f6")),
                Span::new(empty).fg(hex("#1e293b")),
                Span::new("  "),
                Span::new(format!("{remaining} remaining")).fg(hex(remaining_color)),
            ]),
        );
    }
}

/// Feeds a key to a select list, translating the vi-style `j`/`k` hints.
fn feed_select(list: &mut SelectList, app: &mut App, key: KeyEvent) -> bool {
    match key.key {
        Key::Character('j') => list.on_key(app, KeyEvent::new(Key::ArrowDown, NodeId::default())),
        Key::Character('k') => list.on_key(app, KeyEvent::new(Key::ArrowUp, NodeId::default())),
        _ => list.on_key(app, key),
    }
}

impl ExampleApp for InputSelectLayoutExample {
    fn run(&mut self, app: &mut App) {
        if self.root.is_some() {
            self.destroy(app);
        }
        self.build(app);
        self.focus_index(app, 0);
        self.update_preview(app);
        self.update_input_label(app);
    }

    fn destroy(&mut self, app: &mut App) {
        if let Some(root) = self.root.take() {
            app.engine().remove_node(root);
        }
        self.header_title = None;
        self.color_box = None;
        self.size_box = None;
        self.input_wrapper = None;
        self.preview_text = None;
        self.input_label = None;
        self.footer_text = None;
        self.color_select = None;
        self.size_select = None;
        self.text_input = None;
        self.focus_index = 0;
    }

    fn on_key(&mut self, app: &mut App, key: KeyEvent) -> bool {
        if self.root.is_none() {
            return false;
        }

        if matches!(key.key, Key::Tab) {
            let step = if key.modifiers.shift { 2 } else { 1 };
            self.focus_index(app, self.focus_index + step);
            return true;
        }

        match self.focus_index {
            0 | 1 => {
                let consumed = {
                    let list = if self.focus_index == 0 {
                        self.color_select.as_mut()
                    } else {
                        self.size_select.as_mut()
                    };
                    match list {
                        Some(list) => feed_select(list, app, key),
                        None => false,
                    }
                };
                if !consumed {
                    return false;
                }
                if self.focus_index == 0 {
                    if let Some(list) = self.color_select.as_mut() {
                        list.take_selection_changed();
                        list.take_activated();
                    }
                } else if let Some(list) = self.size_select.as_mut() {
                    list.take_selection_changed();
                    list.take_activated();
                }
                self.update_preview(app);
                true
            }
            _ => {
                let consumed = match self.text_input.as_mut() {
                    Some(input) => input.on_key(app, key),
                    None => false,
                };
                if !consumed {
                    return false;
                }
                self.update_input_label(app);
                self.update_preview(app);
                true
            }
        }
    }
}
