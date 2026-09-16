//! `Slider` — horizontal/vertical range input (TS `Slider` counterpart).

use crate::app::{App, KeyEvent};
use crate::rich::{Span, encode_spans};
use crate::widgets::text::{TextOpts, create_text, set_text};
use bettertui_engine::event_bus::Key;
use bettertui_engine::tree::{Color, NodeId};

/// Slider orientation.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SliderOrientation {
    Horizontal,
    Vertical,
}

/// Colors for the slider track/thumb/value.
#[derive(Clone, Copy)]
pub struct SliderColors {
    pub filled: Color,
    pub track: Color,
    pub thumb: Color,
    pub value: Color,
}

/// Options for creating a slider.
pub struct SliderOpts {
    pub id: &'static str,
    pub orientation: SliderOrientation,
    pub min: f64,
    pub max: f64,
    pub step: f64,
    pub value: f64,
    /// Track length in cells (excluding thumb and value label).
    pub track_length: u16,
    pub show_value: bool,
    pub colors: SliderColors,
}

impl SliderOpts {
    pub fn new() -> Self {
        Self {
            id: "",
            orientation: SliderOrientation::Horizontal,
            min: 0.0,
            max: 100.0,
            step: 1.0,
            value: 50.0,
            track_length: 30,
            show_value: true,
            colors: SliderColors {
                filled: Color::rgb(39, 173, 96),
                track: Color::rgb(86, 95, 137),
                thumb: Color::rgb(192, 202, 245),
                value: Color::rgb(192, 202, 245),
            },
        }
    }
}

impl Default for SliderOpts {
    fn default() -> Self {
        Self::new()
    }
}

/// A range input with keyboard control and live value rendering.
pub struct Slider {
    node: NodeId,
    orientation: SliderOrientation,
    min: f64,
    max: f64,
    step: f64,
    value: f64,
    track_length: u16,
    show_value: bool,
    colors: SliderColors,
    focused: bool,
    changed: bool,
}

impl Slider {
    /// Creates the slider inside `parent`.
    pub fn new(app: &mut App, parent: NodeId, opts: SliderOpts) -> Self {
        let node = create_text(app, parent, &TextOpts::new("").height(1));
        let mut slider = Self {
            node,
            orientation: opts.orientation,
            min: opts.min,
            max: opts.max,
            step: opts.step,
            value: opts.value.clamp(opts.min, opts.max),
            track_length: opts.track_length,
            show_value: opts.show_value,
            colors: opts.colors,
            focused: false,
            changed: false,
        };
        slider.render(app);
        slider
    }

    pub fn value(&self) -> f64 {
        self.value
    }

    pub fn set_value(&mut self, app: &mut App, value: f64) {
        self.value = value.clamp(self.min, self.max);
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

    /// Returns and clears the "value changed since last call" flag.
    pub fn take_changed(&mut self) -> bool {
        std::mem::replace(&mut self.changed, false)
    }

    /// Feeds a navigation key; returns `true` when consumed.
    pub fn on_key(&mut self, app: &mut App, key: KeyEvent) -> bool {
        if !self.focused {
            return false;
        }

        let (increase, decrease) = match self.orientation {
            SliderOrientation::Horizontal => (Key::ArrowRight, Key::ArrowLeft),
            SliderOrientation::Vertical => (Key::ArrowDown, Key::ArrowUp),
        };

        let next = match key.key {
            k if k == increase => (self.value + self.step).min(self.max),
            k if k == decrease => (self.value - self.step).max(self.min),
            Key::Home => self.min,
            Key::End => self.max,
            Key::PageUp => (self.value + self.step * 10.0).min(self.max),
            Key::PageDown => (self.value - self.step * 10.0).max(self.min),
            _ => return false,
        };

        if next != self.value {
            self.value = next;
            self.changed = true;
        }
        self.render(app);
        true
    }

    fn render(&mut self, app: &mut App) {
        let content = self.rendered();
        set_text(app, self.node, content);
    }

    fn rendered(&self) -> String {
        let span = (self.max - self.min).max(f64::EPSILON);
        let ratio = ((self.value - self.min) / span).clamp(0.0, 1.0);
        let length = self.track_length.max(2);
        let filled = (ratio * f64::from(length - 1)).round() as u16;

        let (filled_char, empty_char, thumb_char) = match self.orientation {
            SliderOrientation::Horizontal => ('━', '─', '●'),
            SliderOrientation::Vertical => ('▎', '│', '▋'),
        };

        let mut spans: Vec<Span> = Vec::new();
        for i in 0..length {
            let ch = if i < filled { filled_char } else { empty_char };
            let color = if i < filled {
                self.colors.filled
            } else {
                self.colors.track
            };
            spans.push(Span::new(ch.to_string()).fg(color));
            if i == filled {
                spans.push(Span::new(thumb_char.to_string()).fg(self.colors.thumb));
            }
        }

        if self.show_value {
            let label = if self.step.fract() == 0.0 {
                format!(" {}", self.value.round() as i64)
            } else {
                format!(" {:.1}", self.value)
            };
            spans.push(Span::new(label).fg(self.colors.value).bold());
        }

        encode_spans(&spans)
    }
}
