//! `Panel` — the Box-alike container built on engine nodes.

use crate::app::App;
use bettertui_engine::taffy::{
    AlignItems, AlignSelf, Display, FlexDirection, FlexWrap, Gap, JustifyContent, LayoutProps,
    Position, RectValues, Sizing,
};
use bettertui_engine::text::TextAlign;
use bettertui_engine::tree::{BorderStyle, Color, NodeId, NodeKind, Overflow, Style};

/// Uniform cell count helper.
pub fn px(n: u16) -> Sizing {
    Sizing::Points(f32::from(n))
}

/// Percentage-of-parent helper in TS style: `pct(100.0)` fills the parent.
///
/// The engine's `Sizing::Percent` holds a taffy fraction (1.0 = 100%), while
/// the TS examples write `"100%"`; this keeps the 0-100 call-site semantics.
pub fn pct(n: f32) -> Sizing {
    Sizing::Percent(n / 100.0)
}

fn rect_uniform(n: u16) -> RectValues {
    let value = Some(f32::from(n));
    RectValues {
        left: value,
        right: value,
        top: value,
        bottom: value,
    }
}

/// Border description for a panel.
#[derive(Clone)]
pub struct BorderOpts {
    pub style: BorderStyle,
    pub color: Color,
    /// Border color applied while the panel has focus.
    pub focused_color: Option<Color>,
    /// Title rendered into the top border.
    pub title: String,
    pub title_align: TextAlign,
    /// Text rendered over the bottom border row.
    pub bottom_title: String,
}

impl BorderOpts {
    pub fn new(color: Color) -> Self {
        Self {
            style: BorderStyle::Solid,
            color,
            focused_color: None,
            title: String::new(),
            title_align: TextAlign::Left,
            bottom_title: String::new(),
        }
    }

    pub fn style(mut self, style: BorderStyle) -> Self {
        self.style = style;
        self
    }

    pub fn focused_color(mut self, color: Color) -> Self {
        self.focused_color = Some(color);
        self
    }

    pub fn title(mut self, title: impl Into<String>) -> Self {
        self.title = title.into();
        self
    }

    pub fn title_align(mut self, align: TextAlign) -> Self {
        self.title_align = align;
        self
    }

    pub fn bottom_title(mut self, title: impl Into<String>) -> Self {
        self.bottom_title = title.into();
        self
    }
}

/// Options for creating a panel — the Rust counterpart of TS `Box` props.
pub struct PanelOpts {
    pub id: &'static str,
    pub direction: Option<FlexDirection>,
    pub wrap: Option<FlexWrap>,
    pub width: Option<Sizing>,
    pub height: Option<Sizing>,
    pub min_width: Option<u16>,
    pub min_height: Option<u16>,
    pub padding: u16,
    pub margin_top: u16,
    pub margin_bottom: u16,
    pub margin_left: u16,
    pub margin_right: u16,
    pub gap: u16,
    pub justify: Option<JustifyContent>,
    pub align: Option<AlignItems>,
    pub align_self: Option<AlignSelf>,
    pub flex_grow: Option<f32>,
    pub flex_shrink: Option<f32>,
    pub flex_basis: Option<Sizing>,
    pub border: Option<BorderOpts>,
    pub background: Option<Color>,
    pub overflow: Option<Overflow>,
    pub position: Option<Position>,
    pub z_index: i32,
    pub visible: bool,
}

impl Default for PanelOpts {
    fn default() -> Self {
        Self {
            id: "",
            direction: None,
            wrap: None,
            width: None,
            height: None,
            min_width: None,
            min_height: None,
            padding: 0,
            margin_top: 0,
            margin_bottom: 0,
            margin_left: 0,
            margin_right: 0,
            gap: 0,
            justify: None,
            align: None,
            align_self: None,
            flex_grow: None,
            flex_shrink: None,
            flex_basis: None,
            border: None,
            background: None,
            overflow: None,
            position: None,
            z_index: 0,
            visible: true,
        }
    }
}

impl PanelOpts {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn id(mut self, id: &'static str) -> Self {
        self.id = id;
        self
    }

    pub fn direction(mut self, direction: FlexDirection) -> Self {
        self.direction = Some(direction);
        self
    }

    pub fn width(mut self, width: Sizing) -> Self {
        self.width = Some(width);
        self
    }

    pub fn height(mut self, height: Sizing) -> Self {
        self.height = Some(height);
        self
    }

    pub fn min_height(mut self, min_height: u16) -> Self {
        self.min_height = Some(min_height);
        self
    }

    pub fn padding(mut self, padding: u16) -> Self {
        self.padding = padding;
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

    pub fn margin_left(mut self, margin_left: u16) -> Self {
        self.margin_left = margin_left;
        self
    }

    pub fn margin_right(mut self, margin_right: u16) -> Self {
        self.margin_right = margin_right;
        self
    }

    pub fn gap(mut self, gap: u16) -> Self {
        self.gap = gap;
        self
    }

    pub fn justify(mut self, justify: JustifyContent) -> Self {
        self.justify = Some(justify);
        self
    }

    pub fn align(mut self, align: AlignItems) -> Self {
        self.align = Some(align);
        self
    }

    pub fn align_self(mut self, align_self: AlignSelf) -> Self {
        self.align_self = Some(align_self);
        self
    }

    pub fn grow(mut self, flex_grow: f32) -> Self {
        self.flex_grow = Some(flex_grow);
        self
    }

    pub fn shrink(mut self, flex_shrink: f32) -> Self {
        self.flex_shrink = Some(flex_shrink);
        self
    }

    pub fn border(mut self, border: BorderOpts) -> Self {
        self.border = Some(border);
        self
    }

    pub fn background(mut self, background: Color) -> Self {
        self.background = Some(background);
        self
    }

    pub fn overflow(mut self, overflow: Overflow) -> Self {
        self.overflow = Some(overflow);
        self
    }
}

fn margins(opts: &PanelOpts) -> Option<RectValues> {
    let any = opts.margin_top > 0
        || opts.margin_bottom > 0
        || opts.margin_left > 0
        || opts.margin_right > 0;
    if !any {
        return None;
    }
    Some(RectValues {
        top: Some(f32::from(opts.margin_top)),
        bottom: Some(f32::from(opts.margin_bottom)),
        left: Some(f32::from(opts.margin_left)),
        right: Some(f32::from(opts.margin_right)),
    })
}

/// Builds the full [`LayoutProps`] for a panel options struct.
pub fn panel_layout(opts: &PanelOpts) -> LayoutProps {
    LayoutProps {
        display: Display::Flex,
        position: opts.position.unwrap_or(Position::Relative),
        direction: opts.direction.unwrap_or(FlexDirection::Column),
        flex_wrap: opts.wrap.unwrap_or(FlexWrap::NoWrap),
        justify: opts.justify.unwrap_or(JustifyContent::FlexStart),
        align: opts.align.unwrap_or(AlignItems::Stretch),
        align_content: None,
        align_self: opts.align_self,
        flex_grow: opts.flex_grow.unwrap_or(0.0),
        flex_shrink: opts.flex_shrink.unwrap_or(1.0),
        flex_basis: opts.flex_basis,
        gap: Some(Gap::uniform(f32::from(opts.gap))),
        padding: if opts.padding > 0 {
            Some(rect_uniform(opts.padding))
        } else {
            None
        },
        margin: margins(opts),
        border: Some(
            opts.border
                .as_ref()
                .map_or_else(RectValues::default, |_| rect_uniform(1)),
        ),
        width: opts.width,
        height: opts.height,
        min_width: opts.min_width.map(px),
        min_height: opts.min_height.map(px),
        max_width: None,
        max_height: None,
        inset: None,
        aspect_ratio: None,
        overflow: None,
        box_sizing: None,
    }
}

/// Creates a panel under `parent` and returns its node id.
pub fn create_panel(app: &mut App, parent: NodeId, opts: PanelOpts) -> NodeId {
    let mut final_layout = panel_layout(&opts);
    if !opts.visible {
        final_layout.display = bettertui_engine::taffy::Display::None;
    }

    let id = {
        let engine = app.engine();
        let node = engine.create_node(NodeKind::Box);
        engine.set_layout(node, final_layout);

        let mut style = Style::new();
        if let Some(background) = opts.background {
            style = style.bg(background);
        }
        if let Some(border) = &opts.border {
            style = style.border(border.style, border.color);
            if !border.title.is_empty() {
                style = style.text_align(border.title_align);
            }
        }
        engine.set_style(node, style);

        if !opts.visible {
            engine
                .processor_mut()
                .process_single(bettertui_engine::protocol::Command::SetDisplay {
                    id: node,
                    value: bettertui_engine::tree::Display::None,
                })
                .ok();
        }

        if opts.z_index != 0 {
            engine
                .processor_mut()
                .process_single(bettertui_engine::protocol::Command::SetZIndex {
                    id: node,
                    value: opts.z_index,
                })
                .ok();
        }

        if !opts.id.is_empty() {
            engine
                .processor_mut()
                .process_single(bettertui_engine::protocol::Command::SetAttribute {
                    id: node,
                    key: "id".into(),
                    value: opts.id.into(),
                })
                .ok();
        }

        if let Some(border) = &opts.border
            && !border.title.is_empty()
        {
            engine.set_text(node, border.title.clone());
        }

        engine.append_child(parent, node).ok();
        node
    };

    app.track_layout(id, final_layout);
    id
}

/// Updates a panel's border color (focus transitions).
pub fn set_panel_border_color(app: &mut App, node: NodeId, color: Color) {
    let mut style = Style::new();
    style.border_color = Some(color);
    app.engine().set_style(node, style);
}

/// Shows or hides a node (TS `visible` property).
///
/// Uses `Display::None` so a hidden subtree keeps no layout space, matching
/// the TS renderables; the paint-side `hidden` style would only stop painting
/// while still reserving the node's box.
pub fn set_visible(app: &mut App, node: NodeId, visible: bool) {
    let mut layout = app.tracked_layout(node).unwrap_or_default();
    layout.display = if visible {
        bettertui_engine::taffy::Display::Flex
    } else {
        bettertui_engine::taffy::Display::None
    };
    app.engine().set_layout(node, layout);
    app.track_layout(node, layout);

    let visibility = if visible {
        bettertui_engine::tree::Display::Flex
    } else {
        bettertui_engine::tree::Display::None
    };
    app.engine()
        .processor_mut()
        .process_single(bettertui_engine::protocol::Command::SetDisplay {
            id: node,
            value: visibility,
        })
        .ok();
    app.request_render();
}
