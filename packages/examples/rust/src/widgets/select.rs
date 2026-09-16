//! `SelectList` — keyboard-navigable option list (TS `Select` counterpart).

use crate::app::{App, KeyEvent};
use crate::rich::{Span, encode_spans};
use crate::widgets::panel::{PanelOpts, create_panel};
use crate::widgets::text::{TextOpts, create_text, set_text};
use bettertui_engine::event_bus::Key;
use bettertui_engine::taffy::FlexDirection;
use bettertui_engine::tree::{Color, NodeId};

/// One option of a select list.
#[derive(Clone)]
pub struct SelectOption {
    pub name: String,
    pub description: String,
    pub value: String,
}

impl SelectOption {
    pub fn new(
        name: impl Into<String>,
        description: impl Into<String>,
        value: impl Into<String>,
    ) -> Self {
        Self {
            name: name.into(),
            description: description.into(),
            value: value.into(),
        }
    }
}

/// Colors used while rendering the list.
#[derive(Clone, Copy)]
pub struct SelectColors {
    pub text: Color,
    pub focused_text: Color,
    pub selected_text: Color,
    pub selected_background: Color,
    pub description: Color,
    pub selected_description: Color,
    pub scroll_track: Color,
    pub scroll_thumb: Color,
}

/// Options for creating a select list.
pub struct SelectOpts {
    pub id: &'static str,
    pub options: Vec<SelectOption>,
    pub selected_index: usize,
    /// Visible height in terminal rows; the launcher syncs this with the
    /// available content area (TS `syncSelectHeight` counterpart).
    pub visible_rows: usize,
    pub show_description: bool,
    pub show_scroll_indicator: bool,
    pub wrap_selection: bool,
    pub fast_scroll_step: usize,
    pub colors: SelectColors,
}

/// A scrollable, selectable list rendered as a pool of row text nodes plus an
/// optional one-column scroll indicator.
pub struct SelectList {
    container: NodeId,
    rows_panel: NodeId,
    indicator: Option<NodeId>,
    rows: Vec<NodeId>,
    options: Vec<SelectOption>,
    selected_index: usize,
    scroll_offset: usize,
    visible_rows: usize,
    show_description: bool,
    show_scroll_indicator: bool,
    wrap_selection: bool,
    fast_scroll_step: usize,
    colors: SelectColors,
    focused: bool,
    pending_selected: Option<usize>,
    pending_activated: Option<usize>,
}

impl SelectList {
    /// Creates the list inside `parent` (expected to be a bordered panel that
    /// provides the visual frame).
    pub fn new(app: &mut App, parent: NodeId, opts: SelectOpts) -> Self {
        let visible_rows = opts.visible_rows.max(1);
        let show_description = opts.show_description;
        let show_scroll_indicator = opts.show_scroll_indicator;

        let container = create_panel(app, parent, PanelOpts::new().direction(FlexDirection::Row));
        let rows_panel = create_panel(
            app,
            container,
            PanelOpts::new().direction(FlexDirection::Column).grow(1.0),
        );
        let indicator = show_scroll_indicator.then(|| {
            create_text(
                app,
                container,
                &TextOpts::new("").height(visible_rows as u16).shrink(0.0),
            )
        });

        let mut list = Self {
            container,
            rows_panel,
            indicator,
            rows: Vec::new(),
            options: opts.options,
            selected_index: opts.selected_index,
            scroll_offset: 0,
            visible_rows,
            show_description,
            show_scroll_indicator,
            wrap_selection: opts.wrap_selection,
            fast_scroll_step: opts.fast_scroll_step.max(1),
            colors: opts.colors,
            focused: false,
            pending_selected: None,
            pending_activated: None,
        };
        list.clamp_scroll();
        list.rebuild_rows(app);
        list.render(app);
        list
    }

    /// Node id of the internal container (for layout queries).
    pub fn node(&self) -> NodeId {
        self.container
    }

    pub fn selected_index(&self) -> usize {
        self.selected_index
    }

    pub fn selected_option(&self) -> Option<&SelectOption> {
        self.options.get(self.selected_index)
    }

    pub fn option_count(&self) -> usize {
        self.options.len()
    }

    pub fn is_focused(&self) -> bool {
        self.focused
    }

    pub fn focus(&mut self, app: &mut App) {
        self.focused = true;
        self.render(app);
    }

    /// Applies a new color set (theme changes).
    pub fn set_colors(&mut self, app: &mut App, colors: SelectColors) {
        self.colors = colors;
        self.render(app);
    }

    pub fn blur(&mut self, app: &mut App) {
        self.focused = false;
        self.render(app);
    }

    /// Takes the row index activated with Enter (if any) since the last call.
    pub fn take_activated(&mut self) -> Option<usize> {
        self.pending_activated.take()
    }

    /// Takes the changed selection index (if any) since the last call.
    pub fn take_selection_changed(&mut self) -> Option<usize> {
        self.pending_selected.take()
    }

    /// Replaces the option list, preserving the selected entry by name when
    /// possible (mirrors the TS launcher's `updateSelectOptions`).
    pub fn set_options(&mut self, app: &mut App, options: Vec<SelectOption>) {
        let previous = self.selected_option().map(|option| option.name.clone());
        self.options = options;
        self.selected_index = previous
            .and_then(|name| self.options.iter().position(|option| option.name == name))
            .unwrap_or_else(|| self.first_selectable_index());
        self.clamp_scroll();
        self.rebuild_rows(app);
        self.render(app);
    }

    fn first_selectable_index(&self) -> usize {
        self.options
            .iter()
            .position(|option| !option.name.is_empty())
            .unwrap_or(0)
    }

    /// Programmatically moves the selection.
    pub fn set_selected_index(&mut self, app: &mut App, index: usize) {
        if self.options.is_empty() {
            return;
        }
        let clamped = index.min(self.options.len() - 1);
        if clamped != self.selected_index {
            self.selected_index = clamped;
            self.pending_selected = Some(clamped);
        }
        self.clamp_scroll();
        self.render(app);
    }

    /// Sets the visible height in rows (resize handling).
    pub fn set_visible_rows(&mut self, app: &mut App, rows: usize) {
        let rows = rows.max(1);
        if rows == self.visible_rows {
            return;
        }
        self.visible_rows = rows;
        if let Some(indicator) = self.indicator {
            app.engine()
                .set_layout(indicator, text_layout_fixed_height(rows as u16));
        }
        self.clamp_scroll();
        self.rebuild_rows(app);
        self.render(app);
    }

    /// Feeds a navigation key; returns `true` when consumed.
    pub fn on_key(&mut self, app: &mut App, key: KeyEvent) -> bool {
        if !self.focused || self.options.is_empty() {
            return false;
        }

        let last = self.options.len() - 1;
        let step = self.fast_scroll_step;
        let next = match key.key {
            Key::ArrowUp => self.selected_index.saturating_sub(1),
            Key::ArrowDown if self.selected_index < last => self.selected_index + 1,
            Key::ArrowDown => self.wrap_or_stay(),
            Key::PageUp => self.selected_index.saturating_sub(step),
            Key::PageDown => (self.selected_index + step).min(last),
            Key::Home => 0,
            Key::End => last,
            Key::Enter => {
                self.pending_activated = Some(self.selected_index);
                return true;
            }
            _ => return false,
        };

        if next != self.selected_index {
            self.selected_index = next;
            self.pending_selected = Some(next);
        }
        self.clamp_scroll();
        self.render(app);
        true
    }

    fn wrap_or_stay(&self) -> usize {
        let last = self.options.len() - 1;
        if self.wrap_selection { 0 } else { last }
    }

    fn row_height(&self) -> usize {
        usize::from(self.show_description) + 1
    }

    fn visible_options(&self) -> usize {
        (self.visible_rows / self.row_height()).max(1)
    }

    fn clamp_scroll(&mut self) {
        let visible = self.visible_options();
        if self.selected_index < self.scroll_offset {
            self.scroll_offset = self.selected_index;
        } else if self.selected_index >= self.scroll_offset + visible {
            self.scroll_offset = self.selected_index + 1 - visible;
        }
        let total = self.options.len().div_ceil(visible);
        self.scroll_offset = self.scroll_offset.min(total.saturating_sub(visible));
    }

    fn rebuild_rows(&mut self, app: &mut App) {
        let row_height = self.row_height() as u16;
        let needed = self.visible_options();
        while self.rows.len() < needed {
            let node = create_text(
                app,
                self.rows_panel,
                &TextOpts::new("").height(row_height).shrink(0.0),
            );
            self.rows.push(node);
        }
        while self.rows.len() > needed {
            if let Some(node) = self.rows.pop() {
                app.engine().remove_node(node);
            }
        }
    }

    fn render(&mut self, app: &mut App) {
        let visible = self.visible_options();
        let default_bg = Color::Default;

        for (line, node) in self.rows.iter().enumerate() {
            let option_index = self.scroll_offset + line;

            let content = self
                .options
                .get(option_index)
                .map_or_else(String::new, |_| self.render_row(option_index, default_bg));

            set_text(app, *node, content);
        }

        if self.show_scroll_indicator {
            let indicator_content = self.render_indicator(visible);
            if let Some(node) = self.indicator {
                set_text(app, node, indicator_content);
            }
        }
        app.request_render();
    }

    fn render_row(&self, option_index: usize, default_bg: Color) -> String {
        let option = &self.options[option_index];
        let selected = option_index == self.selected_index;
        let fg = if selected {
            self.colors.selected_text
        } else if self.focused {
            self.colors.focused_text
        } else {
            self.colors.text
        };
        let bg = if selected {
            self.colors.selected_background
        } else {
            default_bg
        };
        let description_fg = if selected {
            self.colors.selected_description
        } else {
            self.colors.description
        };

        let indicator = if selected { "› " } else { "  " };
        let mut spans = vec![
            Span::new(indicator).fg(fg).bg(bg),
            Span::new(option.name.clone()).fg(fg).bg(bg),
        ];

        if self.show_description {
            spans.push(Span::new("\n  ").fg(fg).bg(bg));
            spans.push(
                Span::new(option.description.clone())
                    .fg(description_fg)
                    .bg(bg),
            );
        }

        encode_spans(&spans)
    }

    fn render_indicator(&self, visible: usize) -> String {
        let row_height = self.row_height();
        let total_lines = self.options.len() * row_height;
        if total_lines == 0 {
            return String::new();
        }

        let thumb_start = self.scroll_offset * row_height;
        let thumb_end = ((self.scroll_offset + visible) * row_height).min(total_lines);

        let mut out = String::new();
        for line in 0..self.visible_rows {
            if line >= thumb_start && line < thumb_end {
                out.push('█');
            } else {
                out.push('│');
            }
            if line + 1 < self.visible_rows {
                out.push('\n');
            }
        }
        out
    }
}

fn text_layout_fixed_height(height: u16) -> bettertui_engine::taffy::LayoutProps {
    bettertui_engine::taffy::LayoutProps {
        height: Some(bettertui_engine::taffy::Sizing::Points(f32::from(height))),
        ..Default::default()
    }
}
