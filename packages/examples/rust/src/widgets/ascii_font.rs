//! `AsciiFontTitle` — large ASCII-art title (TS `ASCIIFont` counterpart).

use crate::app::App;
use crate::rich::strip_ansi;
use crate::widgets::text::{TextOpts, create_text};
use bettertui_engine::font::ascii as engine_ascii;
use bettertui_engine::tree::{Color, NodeId};

/// A multi-line ASCII-font banner rendered with one text node per font line.
pub struct AsciiFontTitle {
    lines: Vec<NodeId>,
    estimated_height: u16,
}

/// Options for the ASCII-font title.
pub struct AsciiFontOpts {
    pub text: String,
    /// cfonts font name (`tiny`, `block`, `shade`, `slick`, …).
    pub font: String,
    pub color: Color,
    pub margin_top: u16,
    pub margin_bottom: u16,
}

impl AsciiFontTitle {
    /// Creates the banner inside `parent`.
    pub fn new(app: &mut App, parent: NodeId, opts: AsciiFontOpts) -> Self {
        let rendered = engine_ascii::render_text(&opts.text, &opts.font)
            .map(|text| strip_ansi(&text))
            .unwrap_or_else(|| opts.text.clone());
        let rendered = rendered.trim_end_matches('\n').to_string();

        let line_count = rendered.split('\n').count() as u16;
        let mut lines = Vec::new();
        for (index, line) in rendered.split('\n').enumerate() {
            let index = index as u16;
            let mut text_opts = TextOpts::new(line).height(1).shrink(0.0).fg(opts.color);
            if index == 0 {
                text_opts.margin_top = opts.margin_top;
            }
            if index + 1 == line_count {
                text_opts.margin_bottom = opts.margin_bottom;
            }
            lines.push(create_text(app, parent, &text_opts));
        }

        let estimated_height = line_count + opts.margin_top + opts.margin_bottom;

        Self {
            lines,
            estimated_height,
        }
    }

    /// Estimated terminal rows the banner occupies (used by the launcher's
    /// height sync, mirroring TS `getEstimatedHeight()`).
    pub fn estimated_height(&self) -> u16 {
        self.estimated_height
    }

    /// Updates the banner color.
    pub fn set_color(&mut self, app: &mut App, color: Color) {
        for node in &self.lines {
            let mut style = bettertui_engine::tree::Style::new();
            style.fg = Some(color);
            app.engine().set_style(*node, style);
        }
        app.request_render();
    }

    /// Hides or shows the banner.
    pub fn set_visible(&mut self, app: &mut App, visible: bool) {
        for node in &self.lines {
            crate::widgets::panel::set_visible(app, *node, visible);
        }
    }
}
