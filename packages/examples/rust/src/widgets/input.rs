//! `InputField` — single-line text input (TS `Input` counterpart).

use crate::app::{App, KeyEvent};
use crate::widgets::panel::{PanelOpts, create_panel};
use crate::widgets::text::{TextOpts, create_text, set_text};
use bettertui_engine::event_bus::Key;
use bettertui_engine::taffy::FlexDirection;
use bettertui_engine::tree::{Color, NodeId};

/// Options for creating an input field.
pub struct InputOpts {
    pub id: &'static str,
    pub placeholder: String,
    pub placeholder_color: Color,
    pub text_color: Color,
    pub focused_text_color: Color,
    pub cursor_color: Color,
    pub show_cursor: bool,
    /// When set, every character renders as this mask char (password mode).
    pub mask: Option<char>,
    pub max_length: Option<usize>,
    pub width: Option<bettertui_engine::taffy::Sizing>,
    pub height: u16,
}

impl InputOpts {
    pub fn new() -> Self {
        Self {
            id: "",
            placeholder: String::new(),
            placeholder_color: Color::Default,
            text_color: Color::Default,
            focused_text_color: Color::Default,
            cursor_color: Color::Default,
            show_cursor: true,
            mask: None,
            max_length: None,
            width: None,
            height: 1,
        }
    }
}

impl Default for InputOpts {
    fn default() -> Self {
        Self::new()
    }
}

/// Single-line editable text field rendered with an inverse block cursor.
pub struct InputField {
    node: NodeId,
    value: String,
    cursor_offset: usize,
    focused: bool,
    opts: InputOpts,
}

impl InputField {
    /// Creates the input inside `parent`.
    pub fn new(app: &mut App, parent: NodeId, opts: InputOpts) -> Self {
        let container = create_panel(
            app,
            parent,
            PanelOpts::new()
                .direction(FlexDirection::Row)
                .width(opts.width.unwrap_or(bettertui_engine::taffy::Sizing::Auto))
                .height(crate::widgets::panel::px(opts.height)),
        );
        let text = create_text(app, container, &TextOpts::new("").height(opts.height));
        let mut input = Self {
            node: text,
            value: String::new(),
            cursor_offset: 0,
            focused: false,
            opts,
        };
        input.render(app);
        input
    }

    /// The plain text value.
    pub fn value(&self) -> &str {
        &self.value
    }

    /// The rendered text without ANSI sequences.
    pub fn plain_text(&self) -> String {
        crate::rich::strip_ansi(&self.rendered())
    }

    pub fn set_value(&mut self, app: &mut App, value: impl Into<String>) {
        self.value = value.into();
        self.cursor_offset = self.value.chars().count();
        self.render(app);
    }

    pub fn clear(&mut self, app: &mut App) {
        self.value.clear();
        self.cursor_offset = 0;
        self.render(app);
    }

    pub fn cursor_offset(&self) -> usize {
        self.cursor_offset
    }

    pub fn set_cursor_offset(&mut self, app: &mut App, offset: usize) {
        self.cursor_offset = offset.min(self.value.chars().count());
        self.render(app);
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

    fn rendered(&self) -> String {
        use crate::rich::{Span, SpanAttrs, encode_spans};

        if self.value.is_empty() {
            if !self.opts.placeholder.is_empty() && self.focused {
                let cursor = Span::new(" ")
                    .fg(self.opts.placeholder_color)
                    .bg(self.opts.cursor_color);
                return encode_spans(&[
                    Span::new(self.opts.placeholder.clone())
                        .fg(self.opts.placeholder_color)
                        .dim(),
                    cursor,
                ]);
            }
            if !self.opts.placeholder.is_empty() {
                return crate::rich::encode_spans(&[
                    Span::new(self.opts.placeholder.clone()).fg(self.opts.placeholder_color)
                ]);
            }
            return String::new();
        }

        let display: String = match self.opts.mask {
            Some(mask) => std::iter::repeat_n(mask, self.value.chars().count()).collect(),
            None => self.value.clone(),
        };

        if !self.opts.show_cursor || !self.focused {
            return crate::rich::encode_spans(&[Span::new(display).fg(self.current_text_color())]);
        }

        let chars: Vec<char> = display.chars().collect();
        let offset = self.cursor_offset.min(chars.len());
        let before: String = chars[..offset].iter().collect();
        let at = chars.get(offset).copied().unwrap_or(' ');
        let after: String = chars[(offset + 1).min(chars.len())..].iter().collect();

        let color = self.current_text_color();
        let mut spans = Vec::new();
        if !before.is_empty() {
            spans.push(Span::new(before).fg(color));
        }
        spans.push(
            Span::new(at.to_string())
                .fg(self.opts.cursor_color)
                .attrs(SpanAttrs::INVERSE),
        );
        if !after.is_empty() {
            spans.push(Span::new(after).fg(color));
        }
        encode_spans(&spans)
    }

    fn current_text_color(&self) -> Color {
        if self.focused {
            self.opts.focused_text_color
        } else {
            self.opts.text_color
        }
    }

    fn render(&mut self, app: &mut App) {
        let content = self.rendered();
        set_text(app, self.node, content);
    }

    /// Feeds a key event; returns `true` when consumed.
    pub fn on_key(&mut self, app: &mut App, key: KeyEvent) -> bool {
        if !self.focused {
            return false;
        }

        let chars = self.value.chars().count();
        match key.key {
            Key::Character(ch)
                if !key.modifiers.ctrl && !key.modifiers.alt && !key.modifiers.meta =>
            {
                if self.opts.max_length.is_some_and(|max| chars >= max) {
                    return true;
                }
                self.value.insert(self.cursor_char_index(), ch);
                self.cursor_offset += 1;
            }
            Key::Backspace => {
                if self.cursor_offset > 0 {
                    let idx = self.cursor_char_index();
                    self.value.remove(idx.saturating_sub(1));
                    self.cursor_offset -= 1;
                }
            }
            Key::Delete => {
                let idx = self.cursor_char_index();
                if idx < self.value.len() {
                    self.value.remove(idx);
                }
            }
            Key::ArrowLeft => {
                self.cursor_offset = self.cursor_offset.saturating_sub(1);
            }
            Key::ArrowRight => {
                self.cursor_offset = (self.cursor_offset + 1).min(chars);
            }
            Key::Home => self.cursor_offset = 0,
            Key::End => self.cursor_offset = chars,
            Key::Character(' ') if !key.modifiers.ctrl => {
                self.value.insert(self.cursor_char_index(), ' ');
                self.cursor_offset += 1;
            }
            _ => return false,
        }
        self.render(app);
        true
    }

    fn cursor_char_index(&self) -> usize {
        self.value
            .char_indices()
            .nth(self.cursor_offset)
            .map(|(i, _)| i)
            .unwrap_or(self.value.len())
    }
}
