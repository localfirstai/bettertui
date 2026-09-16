//! `TabSelect` — horizontal tab bar (TS `TabSelect` counterpart).

use crate::app::{App, KeyEvent};
use crate::rich::{Span, encode_spans};
use crate::widgets::text::{TextOpts, create_text, set_text};
use bettertui_engine::event_bus::Key;
use bettertui_engine::tree::{Color, NodeId};

/// Colors for the tab bar.
#[derive(Clone, Copy)]
pub struct TabColors {
    pub text: Color,
    pub selected_text: Color,
    pub underline: Color,
}

/// Options for creating a tab bar.
pub struct TabSelectOpts {
    pub id: &'static str,
    pub tabs: Vec<String>,
    pub selected_index: usize,
    pub colors: TabColors,
}

/// A horizontal tab bar with an underline marking the active tab.
pub struct TabSelect {
    node: NodeId,
    tabs: Vec<String>,
    selected_index: usize,
    colors: TabColors,
    focused: bool,
    pending_activated: Option<usize>,
}

impl TabSelect {
    /// Creates the tab bar inside `parent`.
    pub fn new(app: &mut App, parent: NodeId, opts: TabSelectOpts) -> Self {
        let node = create_text(app, parent, &TextOpts::new("").height(2).shrink(0.0));
        let mut tabs = Self {
            node,
            tabs: opts.tabs,
            selected_index: opts.selected_index,
            colors: opts.colors,
            focused: false,
            pending_activated: None,
        };
        tabs.render(app);
        tabs
    }

    pub fn selected_index(&self) -> usize {
        self.selected_index
    }

    pub fn selected_tab(&self) -> Option<&str> {
        self.tabs.get(self.selected_index).map(String::as_str)
    }

    pub fn focus(&mut self, app: &mut App) {
        self.focused = true;
        self.render(app);
    }

    pub fn blur(&mut self, app: &mut App) {
        self.focused = false;
        self.render(app);
    }

    pub fn is_focused(&self) -> bool {
        self.focused
    }

    /// Takes the tab index activated with Enter (if any) since the last call.
    pub fn take_activated(&mut self) -> Option<usize> {
        self.pending_activated.take()
    }

    /// Feeds a navigation key; returns `true` when consumed.
    pub fn on_key(&mut self, app: &mut App, key: KeyEvent) -> bool {
        if !self.focused || self.tabs.is_empty() {
            return false;
        }

        let last = self.tabs.len() - 1;
        let next = match key.key {
            Key::ArrowLeft => self.selected_index.saturating_sub(1),
            Key::ArrowRight if self.selected_index < last => self.selected_index + 1,
            Key::ArrowRight => 0,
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
        }
        self.render(app);
        true
    }

    fn render(&mut self, app: &mut App) {
        let content = self.rendered();
        set_text(app, self.node, content);
    }

    fn rendered(&self) -> String {
        let mut labels: Vec<Span> = Vec::new();
        let mut underline: Vec<Span> = Vec::new();

        for (index, tab) in self.tabs.iter().enumerate() {
            let active = index == self.selected_index;
            let fg = if active {
                self.colors.selected_text
            } else {
                self.colors.text
            };
            let text = format!(" {tab} ");
            labels.push(Span::new(text).fg(fg).bold());
            labels.push(Span::new(" "));

            let width = tab.chars().count() + 2;
            if active {
                underline.push(Span::new("─".repeat(width)).fg(self.colors.underline));
            } else {
                underline.push(Span::new(" ".repeat(width)));
            }
            underline.push(Span::new(" "));
        }

        let mut spans = labels;
        spans.push(Span::new("\n"));
        spans.extend(underline);
        encode_spans(&spans)
    }
}
