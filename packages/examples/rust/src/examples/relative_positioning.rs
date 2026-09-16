//! Relative Positioning demo — Rust port of `relativePositioning.example.ts`.
//!
//! A header/body/footer chrome around a bordered stage holding three parent
//! boxes: Parent A sweeps the stage on a 2:3 Lissajous path, Parent B travels
//! vertically while reporting its live coordinates, and a static parent stays
//! pinned near the bottom-left corner. Every child keeps its position relative
//! to its own parent while the parents move. `+`/`-` (or `=`/`_`) slow down or
//! speed up the animation in 500 ms steps.
//!
//! Deviation from the TS source: the TS `Screen` container is rebuilt here as
//! plain header/body/footer panels, and theme-mode switching is not ported —
//! the Saha dark tokens are used directly.

use std::time::Instant;

use crate::app::{App, KeyEvent};
use crate::types::ExampleApp;
use crate::widgets::prelude::*;

use bettertui_engine::event_bus::Key;
use bettertui_engine::protocol::Command;
use bettertui_engine::taffy::{
    AlignItems, FlexDirection, JustifyContent, LayoutProps, Position, RectValues,
};
use bettertui_engine::text::TextAlign;
use bettertui_engine::tree::{BorderStyle, Color, NodeId, Overflow};

/// Initial animation period in milliseconds (TS `animationSpeed`).
const BASE_SPEED_MS: u64 = 4000;
/// Slowest allowed animation period.
const MAX_SPEED_MS: u64 = 8000;
/// Fastest allowed animation period.
const MIN_SPEED_MS: u64 = 500;
/// Parent A box dimensions (TS `BOX_A_W` / `BOX_A_H`).
const BOX_A_W: f64 = 32.0;
const BOX_A_H: f64 = 9.0;
/// Parent B box dimensions (TS `BOX_B_W` / `BOX_B_H`).
const BOX_B_W: f64 = 32.0;
const BOX_B_H: f64 = 8.0;

/// Relative Positioning example - Rust port of the vanilla-ts `relativePositioning.example.ts` module.
#[derive(Default)]
pub struct RelativePositioningExample {
    root: Option<NodeId>,
    stage: Option<NodeId>,
    speed_display: Option<NodeId>,
    parent_a: Option<NodeId>,
    parent_b: Option<NodeId>,
    parent_label_b: Option<NodeId>,
    animation_time_ms: f64,
    speed_ms: u64,
    last_tick: Option<Instant>,
}

/// Factory used by the launcher and the standalone binary.
pub fn create() -> Box<dyn ExampleApp> {
    Box::new(RelativePositioningExample::default())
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

/// Marks a node as clipped at its bounds (TS `overflow: "hidden"`).
fn clip(app: &mut App, node: NodeId) {
    let _ = app
        .engine()
        .processor_mut()
        .process_single(Command::SetOverflow {
            id: node,
            value: Overflow::Hidden,
        });
}

/// Repositions an absolutely-positioned mover to `(left, top)`.
fn place(app: &mut App, node: NodeId, left: f32, top: f32) {
    app.engine().set_layout(
        node,
        LayoutProps {
            position: Position::Absolute,
            inset: Some(RectValues {
                left: Some(left),
                top: Some(top),
                ..RectValues::default()
            }),
            ..LayoutProps::default()
        },
    );
}

/// Creates an invisible positioning wrapper removed from flex flow (TS
/// absolutely-positioned parent boxes carrying `zIndex`).
fn mover(app: &mut App, parent: NodeId, id: &'static str, left: f32, top: f32) -> NodeId {
    let opts = vis(PanelOpts::new().id(id));
    let node = create_panel(
        app,
        parent,
        PanelOpts {
            z_index: 50,
            ..opts
        },
    );
    place(app, node, left, top);
    node
}

impl RelativePositioningExample {
    fn build(&mut self, app: &mut App) {
        let bg = hex("#0D1117");
        let surface = hex("#161B22");
        let highlight = hex("#27AD60");
        let header_fg = hex("#27AD60");
        let footer_fg = hex("#848D97");
        let (success, warning) = (hex("#3FB950"), hex("#D29922"));
        let text = hex("#E6EDF3");

        app.set_background_color(bg);

        let root = create_panel(
            app,
            app.root(),
            vis(PanelOpts::new()
                .id("relative-position-screen")
                .direction(FlexDirection::Column)
                .width(pct(100.0))
                .height(pct(100.0))
                .background(bg)),
        );

        let header = create_panel(
            app,
            root,
            vis(PanelOpts::new()
                .id("screen-header")
                .direction(FlexDirection::Row)
                .height(px(3))
                .shrink(0.0)
                .justify(JustifyContent::Center)
                .align(AlignItems::Center)
                .background(surface)
                .border(BorderOpts::new(highlight).style(BorderStyle::Double))),
        );
        create_text(
            app,
            header,
            &TextOpts {
                content: "Relative Positioning Demo - Child positions are relative to parent"
                    .into(),
                fg: Some(header_fg),
                height: Some(1),
                flex_grow: Some(1.0),
                align: Some(TextAlign::Center),
                z_index: 1,
                ..TextOpts::default()
            },
        );

        let body = create_panel(
            app,
            root,
            vis(PanelOpts::new()
                .id("screen-body")
                .direction(FlexDirection::Column)
                .grow(1.0)
                .padding(2)
                .background(bg)),
        );

        let stage = create_panel(
            app,
            body,
            vis(PanelOpts::new()
                .id("animation-stage")
                .direction(FlexDirection::Column)
                .grow(1.0)
                .margin_top(1)
                .background(bg)
                .border(BorderOpts::new(highlight).style(BorderStyle::Double))),
        );
        clip(app, stage);

        let footer = create_panel(
            app,
            root,
            vis(PanelOpts::new()
                .id("screen-footer")
                .direction(FlexDirection::Row)
                .height(px(3))
                .shrink(0.0)
                .justify(JustifyContent::SpaceBetween)
                .align(AlignItems::Center)
                .background(hex("#1C2128"))
                .border(BorderOpts::new(highlight).style(BorderStyle::Solid))),
        );

        let speed_display = create_text(
            app,
            footer,
            &TextOpts {
                content: format!("Speed: {BASE_SPEED_MS}ms"),
                fg: Some(footer_fg),
                height: Some(1),
                margin_left: 2,
                z_index: 1,
                ..TextOpts::default()
            },
        );
        create_text(
            app,
            footer,
            &TextOpts {
                content: encode_spans(&[
                    Span::new("Range: ").fg(footer_fg),
                    Span::new("(min: 500ms, max: 8000ms)").fg(footer_fg).dim(),
                    Span::new(" | \"+\" slow down  \"-\" speed up  (step: 500ms)").fg(footer_fg),
                ]),
                fg: Some(footer_fg),
                height: Some(1),
                margin_right: 2,
                z_index: 1,
                ..TextOpts::default()
            },
        );

        let parent_a = mover(app, stage, "parent-a", 0.0, 0.0);
        let parent_box_a = create_panel(
            app,
            parent_a,
            vis(PanelOpts {
                id: "parent-box-a",
                direction: Some(FlexDirection::Row),
                align: Some(AlignItems::Stretch),
                justify: Some(JustifyContent::SpaceBetween),
                width: Some(px(32)),
                height: Some(px(9)),
                background: Some(surface),
                z_index: 1,
                border: Some(
                    BorderOpts::new(highlight)
                        .style(BorderStyle::Double)
                        .title("Parent A (moves in circle)")
                        .title_align(TextAlign::Center),
                ),
                ..PanelOpts::new()
            }),
        );
        for (id, title, background) in [
            ("child-a1", "Child 1", success),
            ("child-a2", "Child 2", warning),
            ("child-a3", "Child 3", highlight),
        ] {
            create_panel(
                app,
                parent_box_a,
                vis(PanelOpts {
                    id,
                    min_width: Some(8),
                    flex_grow: Some(1.0),
                    background: Some(background),
                    border: Some(
                        BorderOpts::new(surface)
                            .style(BorderStyle::Solid)
                            .title(title)
                            .title_align(TextAlign::Center),
                    ),
                    ..PanelOpts::new()
                }),
            );
        }

        let parent_b = mover(app, stage, "parent-b", 0.0, 0.0);
        let parent_box_b = create_panel(
            app,
            parent_b,
            vis(PanelOpts {
                id: "parent-box-b",
                direction: Some(FlexDirection::Column),
                justify: Some(JustifyContent::SpaceBetween),
                width: Some(px(32)),
                height: Some(px(8)),
                padding: 1,
                background: Some(surface),
                z_index: 1,
                border: Some(
                    BorderOpts::new(success)
                        .style(BorderStyle::Dotted)
                        .title("Parent B (moves vertically)")
                        .title_align(TextAlign::Center),
                ),
                ..PanelOpts::new()
            }),
        );
        let parent_label_b = create_text(
            app,
            parent_box_b,
            &TextOpts {
                content: "Parent B Position: (50, 8)".into(),
                fg: Some(text),
                z_index: 2,
                ..TextOpts::default()
            },
        );
        create_text(
            app,
            parent_box_b,
            &TextOpts {
                content: "Child at relative (1,3)".into(),
                fg: Some(footer_fg),
                z_index: 2,
                ..TextOpts::default()
            },
        );

        let init_stage_h = (f64::from(app.height()) - 13.0).max(16.0);
        let static_top = (init_stage_h - 8.0).max(1.0) as f32;
        let static_parent = mover(app, stage, "static-parent", 1.0, static_top);
        let static_box = create_panel(
            app,
            static_parent,
            vis(PanelOpts {
                id: "static-box",
                direction: Some(FlexDirection::Column),
                width: Some(px(32)),
                height: Some(px(7)),
                padding: 1,
                background: Some(surface),
                z_index: 1,
                border: Some(
                    BorderOpts::new(warning)
                        .style(BorderStyle::Solid)
                        .title("Static Parent (doesn't move)")
                        .title_align(TextAlign::Center),
                ),
                ..PanelOpts::new()
            }),
        );
        clip(app, static_box);
        create_text(
            app,
            static_box,
            &TextOpts {
                content: "Static child at (2,2)".into(),
                fg: Some(footer_fg),
                z_index: 2,
                ..TextOpts::default()
            },
        );
        create_text(
            app,
            static_box,
            &TextOpts {
                content: "Never moves from here".into(),
                fg: Some(footer_fg),
                z_index: 2,
                ..TextOpts::default()
            },
        );

        self.root = Some(root);
        self.stage = Some(stage);
        self.speed_display = Some(speed_display);
        self.parent_a = Some(parent_a);
        self.parent_b = Some(parent_b);
        self.parent_label_b = Some(parent_label_b);
        self.animation_time_ms = 0.0;
        self.speed_ms = BASE_SPEED_MS;
        self.last_tick = None;
    }

    /// Rewrites the footer speed readout after a `+`/`-` keypress.
    fn update_speed_display(&self, app: &mut App) {
        if let Some(node) = self.speed_display {
            set_text(app, node, format!("Speed: {}ms", self.speed_ms));
        }
    }
}

impl ExampleApp for RelativePositioningExample {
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
        self.stage = None;
        self.speed_display = None;
        self.parent_a = None;
        self.parent_b = None;
        self.parent_label_b = None;
        self.animation_time_ms = 0.0;
        self.speed_ms = BASE_SPEED_MS;
        self.last_tick = None;
    }

    fn on_key(&mut self, app: &mut App, key: KeyEvent) -> bool {
        if self.root.is_none() {
            return false;
        }
        match key.key {
            Key::Character('+') | Key::Character('=') => {
                self.speed_ms = (self.speed_ms + 500).min(MAX_SPEED_MS);
                self.update_speed_display(app);
                true
            }
            Key::Character('-') | Key::Character('_') => {
                self.speed_ms = self.speed_ms.saturating_sub(500).max(MIN_SPEED_MS);
                self.update_speed_display(app);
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
        self.animation_time_ms += delta;

        let stage_w = f64::from(app.width().saturating_sub(6)).max(40.0);
        let stage_h = f64::from(app.height().saturating_sub(13)).max(16.0);
        let speed = self.speed_ms as f64;

        let t = (self.animation_time_ms / speed) * std::f64::consts::TAU;
        let ax = ((t * 2.0 + std::f64::consts::FRAC_PI_4).sin() * 0.5 + 0.5) * (stage_w - BOX_A_W);
        let ay = ((t * 3.0).sin() * 0.5 + 0.5) * (stage_h - BOX_A_H);

        let bx = (stage_w * 0.62).floor().clamp(0.0, stage_w - BOX_B_W);
        let vert = (self.animation_time_ms / (speed * 1.5)) * std::f64::consts::TAU;
        let by = (vert.sin() * 0.5 + 0.5) * (stage_h - BOX_B_H);

        if let Some(node) = self.parent_a {
            place(app, node, ax.round() as f32, ay.round() as f32);
        }
        if let Some(node) = self.parent_b {
            place(app, node, bx as f32, by.round() as f32);
        }
        if let Some(node) = self.parent_label_b {
            set_text(
                app,
                node,
                format!("Parent B Position: ({}, {})", bx as i64, by.round() as i64),
            );
        }
        app.request_render();
    }
}
