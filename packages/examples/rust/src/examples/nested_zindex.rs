//! Nested Z-Index demo — Rust port of `nestedZindex.example.ts`.
//!
//! Three overlapping bordered groups (each with two labeled child boxes)
//! demonstrate that a parent's z-index gates its subtree: an animation cycles
//! the groups through four layering phases — original hierarchy, C on top,
//! B on top, and equal parents where the children's own z-index decides.
//! `+`/`-` (or `=`/`_`) speed the cycle up or down.
//!
//! Runtime z-index changes are issued with `Command::SetZIndex`, matching the
//! TS `zIndex` setter on live renderables.

use std::time::Instant;

use crate::app::{App, KeyEvent};
use crate::types::ExampleApp;
use crate::widgets::prelude::*;

use bettertui_engine::event_bus::Key;
use bettertui_engine::protocol::Command;
use bettertui_engine::taffy::{
    AlignItems, FlexDirection, JustifyContent, LayoutProps, Position, RectValues, Sizing,
};
use bettertui_engine::text::TextAlign;
use bettertui_engine::tree::{BorderStyle, Color, NodeId, Style};

/// Duration of one animation phase (TS `animationSpeed`).
const BASE_SPEED_MS: u64 = 2000;
/// Phase descriptions shown by the status line.
const PHASES: [&str; 4] = [
    "Original Hierarchy",
    "C Group on Top",
    "B Group on Top",
    "Equal Parents — child z-index decides",
];

/// Nested Zindex example - Rust port of the vanilla-ts `nestedZindex.example.ts` module.
#[derive(Default)]
pub struct NestedZindexExample {
    root: Option<NodeId>,
    group_a: Option<NodeId>,
    group_b: Option<NodeId>,
    group_c: Option<NodeId>,
    phase_indicator: Option<NodeId>,
    zindex_display: Option<NodeId>,
    phase: i32,
    speed_ms: u64,
    elapsed_ms: f64,
    last_tick: Option<Instant>,
}

/// Factory used by the launcher and the standalone binary.
pub fn create() -> Box<dyn ExampleApp> {
    Box::new(NestedZindexExample::default())
}

fn hex(hex: &str) -> Color {
    Color::parse(hex).unwrap_or_default()
}

/// Panel options with the TS `Box` default visibility applied.
fn vis(opts: PanelOpts) -> PanelOpts {
    PanelOpts {
        visible: true,
        ..opts
    }
}

/// Applies a runtime z-index change (TS `renderable.zIndex = value`).
fn set_z_index(app: &mut App, node: NodeId, value: i32) {
    let _ = app
        .engine()
        .processor_mut()
        .process_single(Command::SetZIndex { id: node, value });
}

/// Absolute layout for a fixed-size bordered box anchored at `(left, top)`.
/// `centered` adds the TS child-box flex centering (row / center / center).
fn abs_layout(left: f32, top: f32, width: u16, height: u16, centered: bool) -> LayoutProps {
    let (direction, justify, align) = if centered {
        (
            FlexDirection::Row,
            JustifyContent::Center,
            AlignItems::Center,
        )
    } else {
        (
            FlexDirection::Column,
            JustifyContent::FlexStart,
            AlignItems::Stretch,
        )
    };
    LayoutProps {
        position: Position::Absolute,
        direction,
        justify,
        align,
        width: Some(Sizing::Points(f32::from(width))),
        height: Some(Sizing::Points(f32::from(height))),
        border: Some(RectValues {
            left: Some(1.0),
            right: Some(1.0),
            top: Some(1.0),
            bottom: Some(1.0),
        }),
        inset: Some(RectValues {
            left: Some(left),
            top: Some(top),
            ..RectValues::default()
        }),
        ..LayoutProps::default()
    }
}

/// Geometry + layering for an absolutely positioned box.
struct AbsSpec {
    left: f32,
    top: f32,
    width: u16,
    height: u16,
    z_index: i32,
}

/// Creates an absolutely-positioned bordered box with `z_index` under `parent`.
fn absolute_box(
    app: &mut App,
    parent: NodeId,
    id: &'static str,
    spec: AbsSpec,
    border: BorderOpts,
    background: Color,
    centered: bool,
) -> NodeId {
    let AbsSpec {
        left,
        top,
        width,
        height,
        z_index,
    } = spec;
    let opts = vis(PanelOpts::new()
        .id(id)
        .width(px(width))
        .height(px(height))
        .background(background)
        .border(border));
    let node = create_panel(app, parent, PanelOpts { z_index, ..opts });
    app.engine()
        .set_layout(node, abs_layout(left, top, width, height, centered));
    node
}

/// Rewrites a text node's foreground color via a partial style merge.
fn text_fg(app: &mut App, node: NodeId, color: Color) {
    let mut style = Style::new();
    style.fg = Some(color);
    app.engine().set_style(node, style);
}

/// Creates an absolutely-anchored text line pinned to the body's bottom edge.
fn bottom_text(app: &mut App, parent: NodeId, left: f32, bottom: f32) -> NodeId {
    let node = create_text(app, parent, &TextOpts::new(""));
    app.engine().set_layout(
        node,
        LayoutProps {
            position: Position::Absolute,
            inset: Some(RectValues {
                left: Some(left),
                bottom: Some(bottom),
                ..RectValues::default()
            }),
            ..LayoutProps::default()
        },
    );
    node
}

/// A labeled child box with a bold single-letter badge centered inside it.
struct ChildSpec<'a> {
    id: &'static str,
    geometry: AbsSpec,
    border_style: BorderStyle,
    border_color: Color,
    background: Color,
    title: &'a str,
    badge: &'a str,
    badge_color: Color,
}

fn child_box(app: &mut App, parent: NodeId, spec: ChildSpec<'_>) -> NodeId {
    let node = absolute_box(
        app,
        parent,
        spec.id,
        spec.geometry,
        BorderOpts::new(spec.border_color)
            .style(spec.border_style)
            .title(format!(" {} ", spec.title))
            .title_align(TextAlign::Center),
        spec.background,
        true,
    );
    create_text(
        app,
        node,
        &TextOpts {
            content: spec.badge.to_string(),
            fg: Some(spec.badge_color),
            bold: true,
            ..TextOpts::default()
        },
    );
    node
}

impl NestedZindexExample {
    fn build(&mut self, app: &mut App) {
        let background = hex("#0D1117");
        let (primary, secondary) = (hex("#27AD60"), hex("#161B22"));
        let (muted, muted_fg) = (hex("#1C2128"), hex("#848D97"));
        let (accent, border) = (hex("#0D2B1E"), hex("#30363D"));
        let (ring, info, warning) = (hex("#27AD60"), hex("#58A6FF"), hex("#D29922"));
        let foreground = hex("#E6EDF3");

        app.set_background_color(background);

        let root = create_panel(
            app,
            app.root(),
            vis(PanelOpts::new()
                .id("nestedZindex-body")
                .width(pct(100.0))
                .height(pct(100.0))
                .background(background)),
        );

        create_text(
            app,
            root,
            &TextOpts {
                content: "Nested Render Objects & Z-Index Demo".into(),
                fg: Some(primary),
                bold: true,
                underline: true,
                absolute: Some((2, 1)),
                z_index: 1000,
                ..TextOpts::default()
            },
        );

        let group_a = absolute_box(
            app,
            root,
            "parent-group-a",
            AbsSpec {
                left: 4.0,
                top: 4.0,
                width: 50,
                height: 16,
                z_index: 100,
            },
            BorderOpts::new(primary)
                .title("Group A  (z=100)")
                .title_align(TextAlign::Center),
            secondary,
            false,
        );
        child_box(
            app,
            group_a,
            ChildSpec {
                id: "box-a1",
                geometry: AbsSpec {
                    left: 2.0,
                    top: 2.0,
                    width: 22,
                    height: 5,
                    z_index: 10,
                },
                border_style: BorderStyle::Solid,
                border_color: ring,
                background: accent,
                title: "z=10",
                badge: "A1",
                badge_color: primary,
            },
        );
        child_box(
            app,
            group_a,
            ChildSpec {
                id: "box-a2",
                geometry: AbsSpec {
                    left: 2.0,
                    top: 9.0,
                    width: 14,
                    height: 3,
                    z_index: 5,
                },
                border_style: BorderStyle::Solid,
                border_color: border,
                background: secondary,
                title: "z=5",
                badge: "A2",
                badge_color: muted_fg,
            },
        );

        let group_b = absolute_box(
            app,
            root,
            "parent-group-b",
            AbsSpec {
                left: 16.0,
                top: 7.0,
                width: 50,
                height: 16,
                z_index: 50,
            },
            BorderOpts::new(info)
                .title("Group B  (z=50)")
                .title_align(TextAlign::Center),
            muted,
            false,
        );
        child_box(
            app,
            group_b,
            ChildSpec {
                id: "box-b1",
                geometry: AbsSpec {
                    left: 2.0,
                    top: 2.0,
                    width: 22,
                    height: 5,
                    z_index: 20,
                },
                border_style: BorderStyle::Double,
                border_color: info,
                background: secondary,
                title: "z=20",
                badge: "B1",
                badge_color: info,
            },
        );
        child_box(
            app,
            group_b,
            ChildSpec {
                id: "box-b2",
                geometry: AbsSpec {
                    left: 2.0,
                    top: 9.0,
                    width: 14,
                    height: 3,
                    z_index: 15,
                },
                border_style: BorderStyle::Solid,
                border_color: border,
                background: muted,
                title: "z=15",
                badge: "B2",
                badge_color: muted_fg,
            },
        );

        let group_c = absolute_box(
            app,
            root,
            "parent-group-c",
            AbsSpec {
                left: 28.0,
                top: 10.0,
                width: 50,
                height: 16,
                z_index: 20,
            },
            BorderOpts::new(warning)
                .title("Group C  (z=20)")
                .title_align(TextAlign::Center),
            accent,
            false,
        );
        child_box(
            app,
            group_c,
            ChildSpec {
                id: "box-c1",
                geometry: AbsSpec {
                    left: 2.0,
                    top: 2.0,
                    width: 22,
                    height: 5,
                    z_index: 30,
                },
                border_style: BorderStyle::Dotted,
                border_color: warning,
                background: secondary,
                title: "z=30",
                badge: "C1",
                badge_color: warning,
            },
        );
        child_box(
            app,
            group_c,
            ChildSpec {
                id: "box-c2",
                geometry: AbsSpec {
                    left: 2.0,
                    top: 9.0,
                    width: 14,
                    height: 3,
                    z_index: 25,
                },
                border_style: BorderStyle::Solid,
                border_color: border,
                background: muted,
                title: "z=25",
                badge: "C2",
                badge_color: muted_fg,
            },
        );

        let explanation1 = bottom_text(app, root, 2.0, 4.0);
        set_text(
            app,
            explanation1,
            "A → A1 (z=10)  A2 (z=5)   ·   B → B1 (z=20)  B2 (z=15)   ·   C → C1 (z=30)  C2 (z=25)",
        );
        text_fg(app, explanation1, muted_fg);

        let explanation2 = bottom_text(app, root, 2.0, 3.0);
        set_text(
            app,
            explanation2,
            "Group z-index beats child z-index — C1 (z=30) is occluded by Group A (z=100) when Group C has z=20",
        );
        text_fg(app, explanation2, muted_fg);

        let phase_indicator = create_text(
            app,
            root,
            &TextOpts {
                content: "Animation Phase: 1/4".into(),
                fg: Some(foreground),
                bold: true,
                z_index: 1000,
                ..TextOpts::default()
            },
        );
        app.engine().set_layout(
            phase_indicator,
            LayoutProps {
                position: Position::Absolute,
                inset: Some(RectValues {
                    left: Some(2.0),
                    bottom: Some(1.0),
                    ..RectValues::default()
                }),
                ..LayoutProps::default()
            },
        );

        let zindex_display = create_text(
            app,
            root,
            &TextOpts {
                content: "Current Z-Indices — A:100  B:50  C:20".into(),
                fg: Some(muted_fg),
                z_index: 1000,
                ..TextOpts::default()
            },
        );
        app.engine().set_layout(
            zindex_display,
            LayoutProps {
                position: Position::Absolute,
                inset: Some(RectValues {
                    left: Some(44.0),
                    bottom: Some(1.0),
                    ..RectValues::default()
                }),
                ..LayoutProps::default()
            },
        );

        self.root = Some(root);
        self.group_a = Some(group_a);
        self.group_b = Some(group_b);
        self.group_c = Some(group_c);
        self.phase_indicator = Some(phase_indicator);
        self.zindex_display = Some(zindex_display);
        self.phase = -1;
        self.speed_ms = BASE_SPEED_MS;
        self.elapsed_ms = 0.0;
        self.last_tick = None;
    }

    /// Re-layers the three groups for `phase` and refreshes the status texts.
    fn apply_phase(&mut self, app: &mut App, phase: i32) {
        let (za, zb, zc) = match phase {
            0 => (100, 50, 20),
            1 => (50, 20, 100),
            2 => (20, 100, 50),
            _ => (60, 60, 60),
        };

        if let Some(node) = self.group_a {
            set_z_index(app, node, za);
            set_text(app, node, format!("Group A  (z={za})"));
        }
        if let Some(node) = self.group_b {
            set_z_index(app, node, zb);
            set_text(app, node, format!("Group B  (z={zb})"));
        }
        if let Some(node) = self.group_c {
            set_z_index(app, node, zc);
            set_text(app, node, format!("Group C  (z={zc})"));
        }
        if let Some(node) = self.phase_indicator {
            set_text(
                app,
                node,
                format!(
                    "Animation Phase: {}/4 — {}",
                    phase + 1,
                    PHASES[phase as usize]
                ),
            );
        }
        if let Some(node) = self.zindex_display {
            set_text(
                app,
                node,
                format!("Current Z-Indices — A:{za}  B:{zb}  C:{zc}"),
            );
        }
        app.request_render();
    }
}

impl ExampleApp for NestedZindexExample {
    fn run(&mut self, app: &mut App) {
        if self.root.is_some() {
            self.destroy(app);
        }
        self.build(app);
    }

    fn destroy(&mut self, app: &mut App) {
        if let Some(root) = self.root.take() {
            app.engine().remove_node(root);
        }
        self.group_a = None;
        self.group_b = None;
        self.group_c = None;
        self.phase_indicator = None;
        self.zindex_display = None;
        self.phase = -1;
        self.speed_ms = BASE_SPEED_MS;
        self.elapsed_ms = 0.0;
        self.last_tick = None;
    }

    fn on_key(&mut self, _app: &mut App, key: KeyEvent) -> bool {
        match key.key {
            Key::Character('+') | Key::Character('=') => {
                self.speed_ms = self.speed_ms.saturating_sub(200).max(500);
                true
            }
            Key::Character('-') | Key::Character('_') => {
                self.speed_ms = (self.speed_ms + 200).min(5000);
                true
            }
            _ => false,
        }
    }

    fn on_tick(&mut self, app: &mut App) {
        if self.root.is_none() {
            return;
        }
        let now = Instant::now();
        let delta = self
            .last_tick
            .map(|tick| tick.elapsed().as_millis() as f64)
            .unwrap_or(0.0);
        self.last_tick = Some(now);
        self.elapsed_ms += delta;

        let total = (self.speed_ms * 4) as f64;
        let phase = ((self.elapsed_ms % total) / self.speed_ms as f64) as i32;
        if phase != self.phase {
            self.phase = phase;
            self.apply_phase(app, phase);
        }
    }
}
