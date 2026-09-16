//! `ScrollBox` — scrollable line buffer (TS `ScrollBox` counterpart).

use crate::app::{App, KeyEvent};
use crate::rich::{Span, encode_spans};
use crate::widgets::panel::{BorderOpts, PanelOpts, create_panel};
use crate::widgets::text::{TextOpts, create_text};
use bettertui_engine::event_bus::Key;
use bettertui_engine::taffy::FlexDirection;
use bettertui_engine::tree::{Color, NodeId, Overflow};

/// Options for creating a scroll box.
pub struct ScrollBoxOpts {
    pub id: &'static str,
    pub width: Option<bettertui_engine::taffy::Sizing>,
    pub height: Option<bettertui_engine::taffy::Sizing>,
    pub border: Option<BorderOpts>,
    pub grow: f32,
    /// Header line rendered above the rows (column titles).
    pub header: Option<String>,
    pub header_color: Option<Color>,
    /// Keeps the view pinned to the newest row when content is appended.
    pub stick_to_bottom: bool,
    pub scroll_step: usize,
}

impl Default for ScrollBoxOpts {
    fn default() -> Self {
        Self {
            id: "",
            width: None,
            height: None,
            border: None,
            grow: 1.0,
            header: None,
            header_color: None,
            stick_to_bottom: true,
            scroll_step: 1,
        }
    }
}

/// A bordered, scrollable list of text rows with dynamic insertion.
pub struct ScrollBox {
    panel: NodeId,
    header_node: Option<NodeId>,
    rows: Vec<String>,
    row_colors: Vec<Option<Color>>,
    view: Vec<NodeId>,
    scroll_offset: usize,
    visible_rows: usize,
    stick_to_bottom: bool,
    scroll_step: usize,
}

impl ScrollBox {
    /// Creates the scroll box inside `parent`.
    pub fn new(app: &mut App, parent: NodeId, opts: ScrollBoxOpts) -> Self {
        let panel = create_panel(
            app,
            parent,
            PanelOpts::new()
                .direction(FlexDirection::Column)
                .overflow(Overflow::Hidden)
                .grow(opts.grow),
        );
        // Width/height/border applied through a follow-up layout + style pass
        // so the defaults stay in one place.
        if let Some(width) = opts.width {
            let mut layout = crate::widgets::panel::panel_layout(
                &PanelOpts::new()
                    .direction(FlexDirection::Column)
                    .overflow(Overflow::Hidden)
                    .grow(opts.grow),
            );
            layout.width = Some(width);
            layout.height = opts.height;
            app.engine().set_layout(panel, layout);
        } else if let Some(height) = opts.height {
            let mut layout = crate::widgets::panel::panel_layout(
                &PanelOpts::new()
                    .direction(FlexDirection::Column)
                    .overflow(Overflow::Hidden)
                    .grow(opts.grow),
            );
            layout.height = Some(height);
            app.engine().set_layout(panel, layout);
        }
        if let Some(border) = opts.border {
            let mut style = bettertui_engine::tree::Style::new();
            style = style.border(border.style, border.color);
            style.border_color = Some(border.color);
            if !border.title.is_empty() {
                style = style.text_align(border.title_align);
                app.engine().set_text(panel, border.title);
            }
            app.engine().set_style(panel, style);
        }

        let header_node = opts.header.map(|header| {
            create_text(
                app,
                panel,
                &TextOpts::new(header)
                    .height(1)
                    .shrink(0.0)
                    .fg(opts.header_color.unwrap_or(Color::Default)),
            )
        });

        let mut scroll_box = Self {
            panel,
            header_node,
            rows: Vec::new(),
            row_colors: Vec::new(),
            view: Vec::new(),
            scroll_offset: 0,
            visible_rows: 1,
            stick_to_bottom: opts.stick_to_bottom,
            scroll_step: opts.scroll_step.max(1),
        };
        scroll_box.sync_view(app);
        scroll_box
    }

    /// Node id of the outer panel (for layout queries).
    pub fn node(&self) -> NodeId {
        self.panel
    }

    pub fn row_count(&self) -> usize {
        self.rows.len()
    }

    /// Node id of the optional header line.
    pub fn header_node(&self) -> Option<NodeId> {
        self.header_node
    }

    /// Adds a row at the end of the buffer.
    pub fn add_row(&mut self, app: &mut App, row: impl Into<String>) {
        self.rows.push(row.into());
        self.row_colors.push(None);
        if self.stick_to_bottom {
            self.scroll_to_bottom();
        }
        self.sync_view(app);
    }

    /// Adds a row with an explicit foreground color.
    pub fn add_colored_row(&mut self, app: &mut App, row: impl Into<String>, color: Color) {
        self.rows.push(row.into());
        self.row_colors.push(Some(color));
        if self.stick_to_bottom {
            self.scroll_to_bottom();
        }
        self.sync_view(app);
    }

    /// Inserts a row at `index`.
    pub fn insert_row(&mut self, app: &mut App, index: usize, row: impl Into<String>) {
        let index = index.min(self.rows.len());
        self.rows.insert(index, row.into());
        self.row_colors.insert(index, None);
        self.sync_view(app);
    }

    pub fn clear(&mut self, app: &mut App) {
        self.rows.clear();
        self.row_colors.clear();
        self.scroll_offset = 0;
        self.sync_view(app);
    }

    pub fn scroll_to_bottom(&mut self) {
        self.scroll_offset = self.rows.len().saturating_sub(self.visible_rows);
    }

    /// Feeds a scroll key; returns `true` when consumed.
    pub fn on_key(&mut self, app: &mut App, key: KeyEvent) -> bool {
        let max_offset = self.rows.len().saturating_sub(self.visible_rows);
        let next = match key.key {
            Key::ArrowUp => self
                .scroll_offset
                .min(max_offset)
                .saturating_sub(self.scroll_step),
            Key::ArrowDown => (self.scroll_offset + self.scroll_step).min(max_offset),
            Key::PageUp => self
                .scroll_offset
                .min(max_offset)
                .saturating_sub(self.visible_rows),
            Key::PageDown => (self.scroll_offset + self.visible_rows).min(max_offset),
            Key::Home => 0,
            Key::End => max_offset,
            _ => return false,
        };
        if next != self.scroll_offset {
            self.scroll_offset = next;
            self.sync_view(app);
        }
        true
    }

    /// Resize handling — `visible_rows` is supplied by the example from the
    /// panel's computed height.
    pub fn set_visible_rows(&mut self, app: &mut App, visible_rows: usize) {
        let visible_rows = visible_rows.max(1);
        if visible_rows == self.visible_rows {
            return;
        }
        self.visible_rows = visible_rows;
        if self.stick_to_bottom {
            self.scroll_to_bottom();
        }
        self.sync_view(app);
    }

    fn sync_view(&mut self, app: &mut App) {
        while self.view.len() < self.visible_rows {
            let node = create_text(app, self.panel, &TextOpts::new("").height(1).shrink(0.0));
            self.view.push(node);
        }
        while self.view.len() > self.visible_rows {
            if let Some(node) = self.view.pop() {
                app.engine().remove_node(node);
            }
        }

        let max_offset = self.rows.len().saturating_sub(self.visible_rows);
        self.scroll_offset = self.scroll_offset.min(max_offset);

        let engine = app.engine();
        for (line, node) in self.view.iter().enumerate() {
            let index = self.scroll_offset + line;
            let content = self.rows.get(index).cloned().unwrap_or_default();
            engine.set_text(*node, content);
            let mut style = bettertui_engine::tree::Style::new();
            style.fg = self.row_colors.get(index).copied().flatten();
            engine.set_style(*node, style);
        }
        app.request_render();
    }
}

/// Convenience: builds a rich header row from column titles.
pub fn header_row(columns: &[&str], widths: &[usize]) -> String {
    let mut spans = Vec::new();
    for (column, width) in columns.iter().zip(widths.iter()) {
        spans.push(Span::new(format!("{:<width$}", column, width = width)));
        spans.push(Span::new("  "));
    }
    encode_spans(&spans)
}
