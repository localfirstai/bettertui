//! TabSelect example — Rust port of the vanilla-ts `tabSelect.example.ts`
//! module.
//!
//! A highlighted header bar, a horizontal tab strip with an active underline
//! and a bordered content pane whose text switches with the selected tab.
//! Left/Right move the selection, `Enter` confirms. Kit deviations: the tab
//! strip renders names plus underline only (no per-tab descriptions, scroll
//! arrows or configurable padding, and a single underline color).

use crate::app::{App, KeyEvent};
use crate::types::ExampleApp;
use crate::widgets::prelude::*;
use bettertui_engine::taffy::FlexDirection;
use bettertui_engine::text::TextAlign;
use bettertui_engine::tree::{BorderStyle, Color, NodeId};

const BG: &str = "#1a1b26";
const HEADER_BG: &str = "#24283b";
const ACCENT: &str = "#7aa2f7";
const COMMENT: &str = "#414868";
const MUTED: &str = "#565f89";
const BRIGHT_FOREGROUND: &str = "#c0caf5";

const TABS: [(&str, &str); 5] = [
    (
        "Overview",
        "Project: BetterTUI\nVersion: 0.1.0\nLicense: MIT\n\nA high-performance terminal UI framework.",
    ),
    (
        "Files",
        "src/\n  index.ts\n  components/\n    Box.ts\n    Text.ts\n    Input.ts\npackage.json\ntsconfig.json",
    ),
    (
        "Terminal",
        "$ pnpm build\n✓ core compiled in 1.2s\n✓ examples compiled in 0.8s\n\nBuild succeeded.",
    ),
    (
        "Extensions",
        "Installed:\n  • Biome (lint + format)\n  • Vitest (test runner)\n  • TypeScript LSP\n\nAvailable: 42 extensions",
    ),
    (
        "Settings",
        "Theme: Midnight\nFont: Monospace 13px\nTabSize: 2\nFormatOnSave: true\nLineNumbers: relative",
    ),
];

const HINT: &str = "← → navigate tabs  ·  Enter confirm  ·  Ctrl+C quit";

/// Maps a hex color string onto the engine color type.
fn hex(value: &str) -> Color {
    Color::parse(value).unwrap_or(Color::Default)
}

/// Tab Select example - Rust port of the vanilla-ts `tabSelect.example.ts` module.
#[derive(Default)]
pub struct TabSelectExample {
    root: Option<NodeId>,
    tabs: Option<TabSelect>,
    content_text: Option<NodeId>,
}

/// Factory used by the launcher and the standalone binary.
pub fn create() -> Box<dyn ExampleApp> {
    Box::new(TabSelectExample::default())
}

impl TabSelectExample {
    /// Shows the content pane text for the currently selected tab.
    fn show_tab_content(&mut self, app: &mut App) {
        let Some(node) = self.content_text else {
            return;
        };
        let index = self.tabs.as_ref().map_or(0, TabSelect::selected_index);
        let content = TABS
            .get(index)
            .map_or_else(String::new, |(_, text)| (*text).to_string());
        set_text(app, node, content);
    }
}

impl ExampleApp for TabSelectExample {
    fn run(&mut self, app: &mut App) {
        app.set_background_color(hex(BG));

        let root_node = app.root();
        let root = create_panel(
            app,
            root_node,
            PanelOpts::new()
                .direction(FlexDirection::Column)
                .width(pct(100.0))
                .height(pct(100.0)),
        );
        self.root = Some(root);

        let header = create_panel(
            app,
            root,
            PanelOpts::new()
                .height(px(2))
                .background(hex(HEADER_BG))
                .shrink(0.0),
        );
        create_text(
            app,
            header,
            &TextOpts {
                margin_left: 2,
                ..TextOpts::new(encode_spans(&[Span::new("TabSelect Example")
                    .fg(hex(ACCENT))
                    .bold()]))
            },
        );
        create_text(
            app,
            root,
            &TextOpts::new("─".repeat(usize::from(app.width()).max(1)))
                .fg(hex(COMMENT))
                .height(1)
                .shrink(0.0),
        );

        let mut tabs = TabSelect::new(
            app,
            root,
            TabSelectOpts {
                id: "tabbar",
                tabs: TABS.iter().map(|(name, _)| (*name).to_string()).collect(),
                selected_index: 0,
                colors: TabColors {
                    text: hex(MUTED),
                    selected_text: hex(ACCENT),
                    underline: hex(ACCENT),
                },
            },
        );
        tabs.focus(app);
        self.tabs = Some(tabs);

        let content_area = create_panel(
            app,
            root,
            PanelOpts::new()
                .grow(1.0)
                .padding(1)
                .margin_top(1)
                .margin_bottom(1)
                .margin_left(2)
                .margin_right(2)
                .border(BorderOpts::new(hex(COMMENT)).style(BorderStyle::Solid)),
        );
        self.content_text = Some(create_text(
            app,
            content_area,
            &TextOpts::new("")
                .fg(hex(BRIGHT_FOREGROUND))
                .grow(1.0)
                .wrap(true),
        ));

        create_text(
            app,
            root,
            &TextOpts {
                align: Some(TextAlign::Center),
                margin_bottom: 1,
                ..TextOpts::new(encode_spans(&[Span::new(HINT).fg(hex(COMMENT))]))
                    .height(1)
                    .shrink(0.0)
            },
        );

        self.show_tab_content(app);
    }

    fn destroy(&mut self, app: &mut App) {
        if let Some(root) = self.root.take() {
            app.engine().remove_node(root);
        }
        self.tabs = None;
        self.content_text = None;
    }

    fn on_key(&mut self, app: &mut App, key: KeyEvent) -> bool {
        let Some(tabs) = self.tabs.as_mut() else {
            return false;
        };
        if !tabs.on_key(app, key) {
            return false;
        }
        tabs.take_activated();
        self.show_tab_content(app);
        true
    }
}
