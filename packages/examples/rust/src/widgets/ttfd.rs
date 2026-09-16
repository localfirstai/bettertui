//! `TimeToFirstDrawText` — footer metric text (TS `TimeToFirstDraw` counterpart).

use crate::app::App;
use crate::widgets::text::{TextOpts, set_text};
use bettertui_engine::tree::{Color, NodeId};

/// Shows the time the app took to produce its first drawn frame; falls back
/// to a running hint until the first frame completes.
pub struct TimeToFirstDrawText {
    node: NodeId,
    color: Color,
    published: bool,
}

impl TimeToFirstDrawText {
    /// Creates the metric line inside `parent`.
    pub fn new(app: &mut App, parent: NodeId, color: Color) -> Self {
        let node = crate::widgets::text::create_text(
            app,
            parent,
            &TextOpts::new("starting renderer...")
                .height(1)
                .shrink(0.0)
                .fg(color),
        );
        Self {
            node,
            color,
            published: false,
        }
    }

    /// Updates the text once the first frame has been drawn.
    pub fn update(&mut self, app: &mut App) {
        if self.published {
            return;
        }
        if let Some(ttfd) = app.time_to_first_draw() {
            let millis = ttfd.as_secs_f64() * 1000.0;

            set_text(
                app,
                self.node,
                crate::rich::encode_spans(&[crate::rich::Span::new(format!(
                    "time to first draw: {millis:.2}ms"
                ))
                .fg(self.color)]),
            );

            self.published = true;
        }
    }

    pub fn set_color(&mut self, app: &mut App, color: Color) {
        self.color = color;
        let mut style = bettertui_engine::tree::Style::new();
        style.fg = Some(color);
        app.engine().set_style(self.node, style);
        app.request_render();
    }

    pub fn node(&self) -> NodeId {
        self.node
    }
}
