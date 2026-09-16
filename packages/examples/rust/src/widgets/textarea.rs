//! `TextArea` — multi-line editor (TS `Textarea` counterpart).

use crate::app::{App, KeyEvent};
use crate::rich::{Span, SpanAttrs, encode_spans};
use crate::widgets::text::{TextOpts, create_text, set_text};
use bettertui_engine::event_bus::Key;
use bettertui_engine::tree::{Color, NodeId};

/// Options for creating a text area.
pub struct TextAreaOpts {
    pub id: &'static str,
    pub initial_text: String,
    /// Visible height in rows (editor window).
    pub visible_rows: usize,
    pub text_color: Color,
    pub cursor_color: Color,
    pub wrap: bool,
}

impl Default for TextAreaOpts {
    fn default() -> Self {
        Self {
            id: "",
            initial_text: String::new(),
            visible_rows: 6,
            text_color: Color::Default,
            cursor_color: Color::Default,
            wrap: false,
        }
    }
}

/// Cursor position (row, char column).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct TextCursor {
    pub row: usize,
    pub col: usize,
}

/// Statistics about the buffer contents (TS live character stats).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct BufferStats {
    pub chars: usize,
    pub words: usize,
    pub lines: usize,
}

/// A multi-line text editor with cursor movement and live stats.
pub struct TextArea {
    node: NodeId,
    lines: Vec<String>,
    cursor: TextCursor,
    visible_rows: usize,
    scroll_row: usize,
    text_color: Color,
    cursor_color: Color,
    wrap: bool,
    focused: bool,
}

impl TextArea {
    /// Creates the text area inside `parent`.
    pub fn new(app: &mut App, parent: NodeId, opts: TextAreaOpts) -> Self {
        let node = create_text(
            app,
            parent,
            &TextOpts::new("")
                .height(opts.visible_rows as u16)
                .shrink(0.0),
        );
        let mut area = Self {
            node,
            lines: opts.initial_text.split('\n').map(str::to_string).collect(),
            cursor: TextCursor { row: 0, col: 0 },
            visible_rows: opts.visible_rows.max(1),
            scroll_row: 0,
            text_color: opts.text_color,
            cursor_color: opts.cursor_color,
            wrap: opts.wrap,
            focused: false,
        };
        if area.lines.is_empty() {
            area.lines.push(String::new());
        }
        area.render(app);
        area
    }

    pub fn text(&self) -> String {
        self.lines.join("\n")
    }

    pub fn stats(&self) -> BufferStats {
        let chars: usize = self
            .lines
            .iter()
            .map(|line| line.chars().count())
            .sum::<usize>()
            + self.lines.len().saturating_sub(1);
        let words = self.text().split_whitespace().count();
        BufferStats {
            chars,
            words,
            lines: self.lines.len(),
        }
    }

    pub fn cursor(&self) -> TextCursor {
        self.cursor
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

    /// Whether word wrapping is enabled.
    pub fn wrap(&self) -> bool {
        self.wrap
    }

    /// Sets the visible height in rows (resize handling).
    pub fn set_visible_rows(&mut self, app: &mut App, rows: usize) {
        self.visible_rows = rows.max(1);
        self.clamp_scroll();
        self.render(app);
    }

    /// Feeds an editing key; returns `true` when consumed.
    pub fn on_key(&mut self, app: &mut App, key: KeyEvent) -> bool {
        if !self.focused {
            return false;
        }

        let last_row = self.lines.len() - 1;
        match key.key {
            Key::Character(ch)
                if !key.modifiers.ctrl && !key.modifiers.alt && !key.modifiers.meta =>
            {
                self.insert_char(ch);
            }
            Key::Character(' ') if !key.modifiers.ctrl => self.insert_char(' '),
            Key::Enter => {
                let line = self.lines[self.cursor.row].clone();
                let (before, after) = self.split_current(&line);
                self.lines[self.cursor.row] = before;
                self.lines.insert(self.cursor.row + 1, after);
                self.cursor.row += 1;
                self.cursor.col = 0;
            }
            Key::Backspace => {
                if self.cursor.col > 0 {
                    let idx =
                        self.char_index(&self.lines[self.cursor.row].clone(), self.cursor.col);
                    let line = &mut self.lines[self.cursor.row];
                    line.remove(idx.saturating_sub(1));
                    self.cursor.col -= 1;
                } else if self.cursor.row > 0 {
                    let current = self.lines.remove(self.cursor.row);
                    self.cursor.row -= 1;
                    self.cursor.col = self.lines[self.cursor.row].chars().count();
                    self.lines[self.cursor.row].push_str(&current);
                }
            }
            Key::Delete => {
                let line = self.lines[self.cursor.row].clone();
                if self.cursor.col < line.chars().count() {
                    let idx = self.char_index(&line, self.cursor.col);
                    self.lines[self.cursor.row].remove(idx);
                } else if self.cursor.row < last_row {
                    let next = self.lines.remove(self.cursor.row + 1);
                    self.lines[self.cursor.row].push_str(&next);
                }
            }
            Key::ArrowLeft => {
                if self.cursor.col > 0 {
                    self.cursor.col -= 1;
                } else if self.cursor.row > 0 {
                    self.cursor.row -= 1;
                    self.cursor.col = self.lines[self.cursor.row].chars().count();
                }
            }
            Key::ArrowRight => {
                if self.cursor.col < self.lines[self.cursor.row].chars().count() {
                    self.cursor.col += 1;
                } else if self.cursor.row < last_row {
                    self.cursor.row += 1;
                    self.cursor.col = 0;
                }
            }
            Key::ArrowUp => {
                self.cursor.row = self.cursor.row.saturating_sub(1);
                self.cursor.col = self
                    .cursor
                    .col
                    .min(self.lines[self.cursor.row].chars().count());
            }
            Key::ArrowDown => {
                if self.cursor.row < last_row {
                    self.cursor.row += 1;
                    self.cursor.col = self
                        .cursor
                        .col
                        .min(self.lines[self.cursor.row].chars().count());
                }
            }
            Key::Home => self.cursor.col = 0,
            Key::End => self.cursor.col = self.lines[self.cursor.row].chars().count(),
            Key::Tab => self.insert_char('\t'),
            _ => return false,
        }

        self.clamp_scroll();
        self.render(app);
        true
    }

    fn split_current(&self, line: &str) -> (String, String) {
        let idx = self.char_index(line, self.cursor.col);
        (line[..idx].to_string(), line[idx..].to_string())
    }

    fn insert_char(&mut self, ch: char) {
        let idx = self.char_index(&self.lines[self.cursor.row].clone(), self.cursor.col);
        let line = &mut self.lines[self.cursor.row];
        line.insert(idx, ch);
        self.cursor.col += 1;
    }

    fn char_index(&self, line: &str, col: usize) -> usize {
        line.char_indices()
            .nth(col)
            .map(|(i, _)| i)
            .unwrap_or(line.len())
    }

    fn clamp_scroll(&mut self) {
        if self.cursor.row < self.scroll_row {
            self.scroll_row = self.cursor.row;
        } else if self.cursor.row >= self.scroll_row + self.visible_rows {
            self.scroll_row = self.cursor.row + 1 - self.visible_rows;
        }
    }

    fn render(&mut self, app: &mut App) {
        let content = self.rendered();
        set_text(app, self.node, content);
    }

    fn rendered(&self) -> String {
        let mut spans: Vec<Span> = Vec::new();
        let rows = self.visible_rows();

        for row in 0..rows {
            let line_index = self.scroll_row + row;
            let line = self.lines.get(line_index).map(String::as_str).unwrap_or("");

            if row + 1 < rows {
                spans.push(Span::new("\n"));
            }
            if line_index == self.cursor.row && self.focused {
                let (before, at, after) = self.split_at_cursor(line);
                if !before.is_empty() {
                    spans.push(Span::new(before).fg(self.text_color));
                }
                let cursor_attrs = if at == " " {
                    SpanAttrs::INVERSE
                } else {
                    SpanAttrs::UNDERLINE | SpanAttrs::INVERSE
                };
                spans.push(Span::new(at).fg(self.cursor_color).attrs(cursor_attrs));
                if !after.is_empty() {
                    spans.push(Span::new(after).fg(self.text_color));
                }
            } else {
                spans.push(Span::new(line.to_string()).fg(self.text_color));
            }
        }

        encode_spans(&spans)
    }

    fn visible_rows(&self) -> usize {
        self.visible_rows
    }

    fn split_at_cursor(&self, line: &str) -> (String, String, String) {
        let idx = self.char_index(line, self.cursor.col);
        let rest = &line[idx..];
        let at = rest.chars().next().unwrap_or(' ').to_string();
        let before = line[..idx].to_string();
        let after = rest.chars().skip(1).collect::<String>();
        (before, at, after)
    }
}
