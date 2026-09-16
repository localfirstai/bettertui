//! Engine-only widget kit for the examples.
//!
//! Everything here is built directly on the `bettertui_engine` primitives
//! (nodes, styles, taffy layout, framebuffer) — no framework layer.

mod ascii_font;
mod input;
mod panel;
mod pass;
mod scroll_box;
mod select;
mod slider;
mod tab_select;
mod text;
mod textarea;
mod ttfd;

pub mod prelude {
    pub use super::ascii_font::{AsciiFontOpts, AsciiFontTitle};
    pub use super::input::{InputField, InputOpts};
    pub use super::panel::{
        BorderOpts, PanelOpts, create_panel, pct, px, set_panel_border_color, set_visible,
    };
    pub use super::pass::{GradientSource, HalfBlockPass, PixelSource, PlasmaSource};
    pub use super::scroll_box::{ScrollBox, ScrollBoxOpts, header_row};
    pub use super::select::{SelectColors, SelectList, SelectOption, SelectOpts};
    pub use super::slider::{Slider, SliderColors, SliderOpts, SliderOrientation};
    pub use super::tab_select::{TabColors, TabSelect, TabSelectOpts};
    pub use super::text::{TextOpts, create_text, set_text};
    pub use super::textarea::{BufferStats, TextArea, TextAreaOpts};
    pub use super::ttfd::TimeToFirstDrawText;
    pub use crate::rich::{Span, SpanAttrs, bold_fg, encode_spans, fg, span};
}

pub use prelude::*;
