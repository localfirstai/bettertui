//! Styled inline spans encoded as SGR-annotated text.
//!
//! The engine's text painter parses embedded ANSI SGR sequences, so a single
//! text node can carry per-character styling. This module is the builder side
//! of that contract — the Rust counterpart of the TS `t`/`fg`/`bold` helpers.

use bettertui_engine::tree::Color;

bitflags::bitflags! {
    /// Text attributes applied to a span.
    #[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
    pub struct SpanAttrs: u8 {
        const BOLD = 0b0000_0001;
        const DIM = 0b0000_0010;
        const ITALIC = 0b0000_0100;
        const UNDERLINE = 0b0000_1000;
        const INVERSE = 0b0001_0000;
        const STRIKETHROUGH = 0b0010_0000;
    }
}

/// A styled run of text.
#[derive(Debug, Clone)]
pub struct Span {
    pub text: String,
    pub fg: Option<Color>,
    pub bg: Option<Color>,
    pub attrs: SpanAttrs,
}

impl Span {
    pub fn new(text: impl Into<String>) -> Self {
        Self {
            text: text.into(),
            fg: None,
            bg: None,
            attrs: SpanAttrs::default(),
        }
    }

    pub fn fg(mut self, color: Color) -> Self {
        self.fg = Some(color);
        self
    }

    pub fn bg(mut self, color: Color) -> Self {
        self.bg = Some(color);
        self
    }

    pub fn attrs(mut self, attrs: SpanAttrs) -> Self {
        self.attrs |= attrs;
        self
    }

    pub fn bold(self) -> Self {
        self.attrs(SpanAttrs::BOLD)
    }

    pub fn dim(self) -> Self {
        self.attrs(SpanAttrs::DIM)
    }

    pub fn italic(self) -> Self {
        self.attrs(SpanAttrs::ITALIC)
    }

    pub fn underline(self) -> Self {
        self.attrs(SpanAttrs::UNDERLINE)
    }

    pub fn inverse(self) -> Self {
        self.attrs(SpanAttrs::INVERSE)
    }

    pub fn strikethrough(self) -> Self {
        self.attrs(SpanAttrs::STRIKETHROUGH)
    }
}

/// Creates a plain span.
pub fn span(text: impl Into<String>) -> Span {
    Span::new(text)
}

/// Creates a foreground-colored span (TS `fg(...)`)`.
pub fn fg(text: impl Into<String>, color: Color) -> Span {
    Span::new(text).fg(color)
}

/// Creates a bold foreground-colored span (TS `bold(fg(...))`)`.
pub fn bold_fg(text: impl Into<String>, color: Color) -> Span {
    Span::new(text).fg(color).bold()
}

fn fg_code(color: Color, out: &mut String) {
    match color {
        Color::Named(named) => {
            let _ = std::fmt::write(out, format_args!("\x1b[{}m", named.ansi_index()));
        }
        Color::Indexed(index) => {
            let _ = std::fmt::write(out, format_args!("\x1b[38;5;{index}m"));
        }
        Color::Rgb { r, g, b } => {
            let _ = std::fmt::write(out, format_args!("\x1b[38;2;{r};{g};{b}m"));
        }
        Color::Default => out.push_str("\x1b[39m"),
    }
}

fn bg_code(color: Color, out: &mut String) {
    match color {
        Color::Named(named) => {
            let _ = std::fmt::write(out, format_args!("\x1b[{}m", named.ansi_index() + 10));
        }
        Color::Indexed(index) => {
            let _ = std::fmt::write(out, format_args!("\x1b[48;5;{index}m"));
        }
        Color::Rgb { r, g, b } => {
            let _ = std::fmt::write(out, format_args!("\x1b[48;2;{r};{g};{b}m"));
        }
        Color::Default => out.push_str("\x1b[49m"),
    }
}

fn attr_codes(attrs: SpanAttrs, out: &mut String) {
    if attrs.contains(SpanAttrs::BOLD) {
        out.push_str("\x1b[1m");
    }
    if attrs.contains(SpanAttrs::DIM) {
        out.push_str("\x1b[2m");
    }
    if attrs.contains(SpanAttrs::ITALIC) {
        out.push_str("\x1b[3m");
    }
    if attrs.contains(SpanAttrs::UNDERLINE) {
        out.push_str("\x1b[4m");
    }
    if attrs.contains(SpanAttrs::INVERSE) {
        out.push_str("\x1b[7m");
    }
    if attrs.contains(SpanAttrs::STRIKETHROUGH) {
        out.push_str("\x1b[9m");
    }
}

/// Encodes spans into a single SGR-annotated string for a text node.
///
/// Each styled span opens its SGR sequence and resets afterwards, so adjacent
/// spans never bleed styling into each other.
pub fn encode_spans(spans: &[Span]) -> String {
    let mut out = String::new();
    for span in spans {
        let styled = span.fg.is_some() || span.bg.is_some() || !span.attrs.is_empty();
        if styled {
            if let Some(fg) = span.fg {
                fg_code(fg, &mut out);
            }
            if let Some(bg) = span.bg {
                bg_code(bg, &mut out);
            }
            attr_codes(span.attrs, &mut out);
        }
        out.push_str(&span.text);
        if styled {
            out.push_str("\x1b[0m");
        }
    }
    out
}

/// Strips ANSI escape sequences from a string.
pub fn strip_ansi(text: &str) -> String {
    let mut out = String::with_capacity(text.len());
    let mut chars = text.chars().peekable();
    while let Some(ch) = chars.next() {
        if ch == '\x1b' {
            if chars.peek() == Some(&'[') {
                chars.next();
                for c in chars.by_ref() {
                    if ('@'..='~').contains(&c) {
                        break;
                    }
                }
            } else if chars.peek() == Some(&']') {
                chars.next();
                while let Some(c) = chars.next() {
                    if c == '\x07' {
                        break;
                    }
                    if c == '\x1b' && chars.peek() == Some(&'\\') {
                        chars.next();
                        break;
                    }
                }
            }
            continue;
        }
        out.push(ch);
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn plain_spans_pass_text_through() {
        assert_eq!(
            encode_spans(&[Span::new("hello"), Span::new(" world")]),
            "hello world"
        );
    }

    #[test]
    fn colored_span_wraps_text_with_reset() {
        let encoded = encode_spans(&[Span::new("a").fg(Color::rgb(1, 2, 3)).bold()]);
        assert_eq!(encoded, "\x1b[38;2;1;2;3m\x1b[1ma\x1b[0m");
    }

    #[test]
    fn strip_ansi_removes_sgr_and_osc() {
        assert_eq!(strip_ansi("\x1b[38;2;1;2;3mred\x1b[0m"), "red");
        assert_eq!(strip_ansi("\x1b]0;title\x07after"), "after");
    }
}
