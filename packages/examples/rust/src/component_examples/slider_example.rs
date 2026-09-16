//! Slider example — Rust port of the vanilla-ts `slider.example.ts` module.
//!
//! Four labeled horizontal sliders (Volume/Brightness/Contrast/Opacity) with
//! live value readouts, then a row of three vertical R/G/B sliders over a
//! navigation hint. `Tab` moves keyboard focus between sliders (clamped, as in
//! the TS demo); arrows/PageUp/PageDown/Home/End adjust the focused slider.
//! Deviations: the TS mouse handling (click-to-jump, drag, scroll wheel,
//! pointer cursor) is not ported because the app host does not route mouse
//! events, and the host maps `Shift+Tab` to `Tab` without a shift modifier on
//! most terminals, so backward focus stepping may be unavailable.

use crate::app::{App, KeyEvent};
use crate::types::ExampleApp;
use crate::widgets::prelude::*;
use bettertui_engine::event_bus::Key;
use bettertui_engine::taffy::{AlignItems, FlexDirection};
use bettertui_engine::text::TextAlign;
use bettertui_engine::tree::{Color, NodeId};

const BG: &str = "#1a1b26";
const ACCENT: &str = "#7aa2f7";
const LABEL: &str = "#a9b1d6";
const COMMENT: &str = "#414868";
const MUTED: &str = "#565f89";
const TRACK: &str = "#333333";

const ROOT_PAD: u16 = 2;
const ROOT_GAP: u16 = 2;
const LABEL_WIDTH: u16 = 12;
const ROW_GAP: u16 = 2;
const H_SLIDER_WIDTH: u16 = 40;
const VERT_HEIGHT: u16 = 12;
const VERT_GAP: u16 = 4;

const SLIDER_DEFS: [(&str, f64, f64, f64, f64, &str); 4] = [
    ("Volume", 0.0, 100.0, 60.0, 1.0, "#7aa2f7"),
    ("Brightness", 0.0, 100.0, 80.0, 5.0, "#9ece6a"),
    ("Contrast", -50.0, 50.0, 0.0, 1.0, "#e0af68"),
    ("Opacity", 0.0, 1.0, 0.8, 0.1, "#bb9af7"),
];

const VERT_COLORS: [&str; 3] = ["#f7768e", "#e0af68", "#9ece6a"];
const VERT_LABELS: [&str; 3] = ["R", "G", "B"];
const VERT_INIT: [f64; 3] = [200.0, 150.0, 100.0];

const HINT: &str = "Tab/Shift+Tab switch focus  ·  ←→ / ↑↓ adjust  ·  Click or drag slider  ·  Scroll wheel  ·  Ctrl+C quit";

/// Maps a hex color string onto the engine color type.
fn hex(value: &str) -> Color {
    Color::parse(value).unwrap_or(Color::Default)
}

/// Formats a value as the TS demo does: one decimal when the range tops out
/// at 1, a rounded integer otherwise.
fn format_value(value: f64, max: f64) -> String {
    if max == 1.0 {
        format!("{value:.1}")
    } else {
        format!("{}", value.round() as i64)
    }
}

/// One slider row plus its external value readout.
struct SliderRow {
    slider: Slider,
    value_text: Option<NodeId>,
    max: f64,
}

/// Slider example - Rust port of the vanilla-ts `slider.example.ts` module.
#[derive(Default)]
pub struct SliderExample {
    root: Option<NodeId>,
    sliders: Vec<SliderRow>,
    active_index: usize,
}

/// Factory used by the launcher and the standalone binary.
pub fn create() -> Box<dyn ExampleApp> {
    Box::new(SliderExample::default())
}

impl SliderExample {
    /// Moves keyboard focus to `index`, clamped to the slider count.
    fn focus_slider(&mut self, app: &mut App, index: usize) {
        if self.sliders.is_empty() {
            return;
        }
        if let Some(row) = self.sliders.get_mut(self.active_index) {
            row.slider.blur(app);
        }
        let clamped = index.min(self.sliders.len() - 1);
        self.active_index = clamped;
        if let Some(row) = self.sliders.get_mut(clamped) {
            row.slider.focus(app);
        }
    }
}

impl ExampleApp for SliderExample {
    fn run(&mut self, app: &mut App) {
        app.set_background_color(hex(BG));

        let root_node = app.root();
        let root = create_panel(
            app,
            root_node,
            PanelOpts::new()
                .direction(FlexDirection::Column)
                .width(pct(100.0))
                .height(pct(100.0))
                .padding(ROOT_PAD)
                .gap(ROOT_GAP),
        );
        self.root = Some(root);

        create_text(
            app,
            root,
            &TextOpts::new(encode_spans(&[Span::new("Slider Component Example")
                .fg(hex(ACCENT))
                .bold()]))
            .height(1)
            .shrink(0.0),
        );
        create_text(
            app,
            root,
            &TextOpts::new("─".repeat(60))
                .fg(hex(COMMENT))
                .height(1)
                .shrink(0.0),
        );

        for (label, min, max, value, step, color) in SLIDER_DEFS {
            let row = create_panel(
                app,
                root,
                PanelOpts::new()
                    .direction(FlexDirection::Row)
                    .gap(ROW_GAP)
                    .align(AlignItems::Center)
                    .shrink(0.0)
                    .margin_bottom(1),
            );
            create_text(
                app,
                row,
                &TextOpts {
                    width: Some(px(LABEL_WIDTH)),
                    ..TextOpts::new(format!("{label}:")).fg(hex(LABEL))
                },
            );
            let slider = Slider::new(
                app,
                row,
                SliderOpts {
                    id: "",
                    orientation: SliderOrientation::Horizontal,
                    min,
                    max,
                    step,
                    value,
                    track_length: H_SLIDER_WIDTH - 2,
                    show_value: false,
                    colors: SliderColors {
                        filled: hex(color),
                        track: hex(TRACK),
                        thumb: hex(color),
                        value: hex(color),
                    },
                },
            );
            let value_text = create_text(
                app,
                row,
                &TextOpts {
                    width: Some(px(8)),
                    ..TextOpts::new(format_value(value, max)).fg(hex(color))
                },
            );
            self.sliders.push(SliderRow {
                slider,
                value_text: Some(value_text),
                max,
            });
        }

        create_text(
            app,
            root,
            &TextOpts::new("Vertical sliders")
                .fg(hex(MUTED))
                .height(1)
                .shrink(0.0),
        );

        let vert_row = create_panel(
            app,
            root,
            PanelOpts::new()
                .direction(FlexDirection::Row)
                .gap(VERT_GAP)
                .align(AlignItems::FlexEnd)
                .height(px(15))
                .shrink(0.0),
        );

        for i in 0..VERT_COLORS.len() {
            let column = create_panel(
                app,
                vert_row,
                PanelOpts::new()
                    .direction(FlexDirection::Column)
                    .align(AlignItems::Center)
                    .gap(1),
            );
            let color = VERT_COLORS[i];
            let slider = Slider::new(
                app,
                column,
                SliderOpts {
                    id: "",
                    orientation: SliderOrientation::Vertical,
                    min: 0.0,
                    max: 255.0,
                    step: 5.0,
                    value: VERT_INIT[i],
                    track_length: VERT_HEIGHT - 2,
                    show_value: false,
                    colors: SliderColors {
                        filled: hex(color),
                        track: hex(TRACK),
                        thumb: hex(color),
                        value: hex(color),
                    },
                },
            );
            create_text(
                app,
                column,
                &TextOpts {
                    align: Some(TextAlign::Center),
                    ..TextOpts::new(VERT_LABELS[i]).fg(hex(color))
                },
            );
            self.sliders.push(SliderRow {
                slider,
                value_text: None,
                max: 255.0,
            });
        }

        create_text(
            app,
            root,
            &TextOpts::new(encode_spans(&[Span::new(HINT).fg(hex(COMMENT))]))
                .height(1)
                .shrink(0.0),
        );

        self.focus_slider(app, 0);
    }

    fn destroy(&mut self, app: &mut App) {
        if let Some(root) = self.root.take() {
            app.engine().remove_node(root);
        }
        self.sliders.clear();
        self.active_index = 0;
    }

    fn on_key(&mut self, app: &mut App, key: KeyEvent) -> bool {
        if key.key == Key::Tab {
            let next = if key.modifiers.shift {
                self.active_index.saturating_sub(1)
            } else {
                self.active_index + 1
            };
            self.focus_slider(app, next);
            return true;
        }
        let Some(row) = self.sliders.get_mut(self.active_index) else {
            return false;
        };
        if !row.slider.on_key(app, key) {
            return false;
        }
        if row.slider.take_changed() {
            let text = format_value(row.slider.value(), row.max);
            if let Some(node) = row.value_text {
                set_text(app, node, text);
            }
        }
        true
    }
}
