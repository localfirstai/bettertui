//! `TextLabel` — text node helpers (TS `Text` counterpart).

use crate::app::App;
use bettertui_engine::taffy::LayoutProps;
use bettertui_engine::taffy::{Position, RectValues, Sizing};
use bettertui_engine::text::TextAlign;
use bettertui_engine::tree::{Color, NodeId, NodeKind, Style};

/// Options for creating a text node — mirrors TS `Text` props.
#[derive(Default)]
pub struct TextOpts {
    pub content: String,
    pub fg: Option<Color>,
    pub bg: Option<Color>,
    pub bold: bool,
    pub dim: bool,
    pub italic: bool,
    pub underline: bool,
    pub wrap: bool,
    pub align: Option<TextAlign>,
    pub width: Option<Sizing>,
    pub height: Option<u16>,
    pub flex_grow: Option<f32>,
    pub flex_shrink: Option<f32>,
    pub margin_top: u16,
    pub margin_bottom: u16,
    pub margin_left: u16,
    pub margin_right: u16,
    pub absolute: Option<(u16, u16)>,
    pub z_index: i32,
}

impl TextOpts {
    pub fn new(content: impl Into<String>) -> Self {
        Self {
            content: content.into(),
            ..Self::default()
        }
    }

    pub fn fg(mut self, color: Color) -> Self {
        self.fg = Some(color);
        self
    }

    pub fn bold(mut self) -> Self {
        self.bold = true;
        self
    }

    pub fn height(mut self, height: u16) -> Self {
        self.height = Some(height);
        self
    }

    pub fn grow(mut self, flex_grow: f32) -> Self {
        self.flex_grow = Some(flex_grow);
        self
    }

    pub fn margin_bottom(mut self, margin_bottom: u16) -> Self {
        self.margin_bottom = margin_bottom;
        self
    }

    pub fn margin_top(mut self, margin_top: u16) -> Self {
        self.margin_top = margin_top;
        self
    }

    pub fn shrink(mut self, flex_shrink: f32) -> Self {
        self.flex_shrink = Some(flex_shrink);
        self
    }

    pub fn wrap(mut self, wrap: bool) -> Self {
        self.wrap = wrap;
        self
    }
}

/// Builds the layout for a text node.
pub fn text_layout(opts: &TextOpts) -> LayoutProps {
    let absolute = opts.absolute.is_some();
    LayoutProps {
        display: bettertui_engine::taffy::Display::Flex,
        position: if absolute {
            Position::Absolute
        } else {
            Position::Relative
        },
        direction: bettertui_engine::taffy::FlexDirection::Column,
        flex_wrap: bettertui_engine::taffy::FlexWrap::NoWrap,
        justify: bettertui_engine::taffy::JustifyContent::FlexStart,
        align: bettertui_engine::taffy::AlignItems::Stretch,
        align_content: None,
        align_self: None,
        flex_grow: opts.flex_grow.unwrap_or(0.0),
        flex_shrink: opts.flex_shrink.unwrap_or(1.0),
        flex_basis: None,
        gap: None,
        padding: None,
        margin: if opts.margin_top > 0
            || opts.margin_bottom > 0
            || opts.margin_left > 0
            || opts.margin_right > 0
        {
            Some(RectValues {
                left: Some(f32::from(opts.margin_left)),
                right: Some(f32::from(opts.margin_right)),
                top: Some(f32::from(opts.margin_top)),
                bottom: Some(f32::from(opts.margin_bottom)),
            })
        } else {
            None
        },
        border: None,
        width: opts.width,
        height: opts.height.map(|h| Sizing::Points(f32::from(h))),
        min_width: None,
        min_height: None,
        max_width: None,
        max_height: None,
        inset: if absolute {
            opts.absolute.map(|(left, top)| RectValues {
                left: Some(f32::from(left)),
                top: Some(f32::from(top)),
                right: None,
                bottom: None,
            })
        } else {
            None
        },
        aspect_ratio: None,
        overflow: None,
        box_sizing: None,
    }
}

/// Builds the style for a text node.
pub fn text_style(opts: &TextOpts) -> Style {
    let mut style = Style::new();
    style.fg = opts.fg;
    style.bg = opts.bg;
    if opts.bold {
        style = style.bold(true);
    }
    if opts.dim {
        style.dim = Some(true);
    }
    if opts.italic {
        style.italic = Some(true);
    }
    if opts.underline {
        style.underline = Some(true);
    }
    if let Some(align) = opts.align {
        style = style.text_align(align);
    }
    style
}

/// Creates a text node under `parent`.
pub fn create_text(app: &mut App, parent: NodeId, opts: &TextOpts) -> NodeId {
    let engine = app.engine();
    let id = engine.create_node(NodeKind::Text);
    engine.set_layout(id, text_layout(opts));
    engine.set_style(id, text_style(opts));
    engine.set_text(id, opts.content.clone());

    let text_wrap = opts.wrap;
    engine
        .processor_mut()
        .process_single(bettertui_engine::protocol::Command::Invalidate { id })
        .ok();
    if text_wrap {
        engine
            .processor_mut()
            .process_single(bettertui_engine::protocol::Command::SetAttribute {
                id,
                key: "wrap".into(),
                value: "word".into(),
            })
            .ok();
    }
    if opts.z_index != 0 {
        engine
            .processor_mut()
            .process_single(bettertui_engine::protocol::Command::SetZIndex {
                id,
                value: opts.z_index,
            })
            .ok();
    }

    engine.append_child(parent, id).ok();
    id
}

/// Replaces a text node's content (rich SGR content allowed).
pub fn set_text(app: &mut App, node: NodeId, content: impl Into<String>) {
    app.engine().set_text(node, content.into());
    app.request_render();
}
