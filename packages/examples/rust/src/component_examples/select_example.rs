//! Select example — Rust port of the vanilla-ts `select.example.ts` module.
//!
//! A bordered menu list beside a detail pane: arrow keys move the selection,
//! `Enter` activates it (the `Quit` entry exits the app) and the detail pane
//! shows the selected option's name, description and value. Kit deviation:
//! the scroll indicator is drawn uncolored by the widget kit.

use crate::app::{App, KeyEvent};
use crate::types::ExampleApp;
use crate::widgets::prelude::*;
use bettertui_engine::taffy::FlexDirection;
use bettertui_engine::text::TextAlign;
use bettertui_engine::tree::{BorderStyle, Color, NodeId, Overflow};

const BG: &str = "#1a1b26";
const ACCENT: &str = "#7aa2f7";
const FOREGROUND: &str = "#a9b1d6";
const COMMENT: &str = "#414868";
const MUTED: &str = "#565f89";
const BRIGHT_FOREGROUND: &str = "#c0caf5";
const SELECTED_BACKGROUND: &str = "#2a2e43";

const MENU_OPTIONS: [(&str, &str, &str); 10] = [
    ("New Project", "Create a new project from a template", "new"),
    ("Open Project", "Open an existing project from disk", "open"),
    ("Clone Repo", "Clone a remote Git repository", "clone"),
    (
        "Recent Files",
        "Quickly jump to recently opened files",
        "recent",
    ),
    (
        "Settings",
        "Edit editor and workspace preferences",
        "settings",
    ),
    ("Extensions", "Browse and install extensions", "ext"),
    (
        "Keyboard Shortcuts",
        "View and customise keyboard bindings",
        "keys",
    ),
    ("Command Palette", "Run any command by name", "cmd"),
    ("About", "Version info and release notes", "about"),
    ("Quit", "Exit the application", "quit"),
];

const HINT: &str = "↑↓ navigate  ·  Enter confirm  ·  Esc return";

/// Maps a hex color string onto the engine color type.
fn hex(value: &str) -> Color {
    Color::parse(value).unwrap_or(Color::Default)
}

/// Builds the menu options from the static definitions.
fn menu_options() -> Vec<SelectOption> {
    MENU_OPTIONS
        .iter()
        .map(|(name, description, value)| SelectOption::new(*name, *description, *value))
        .collect()
}

/// Select example - Rust port of the vanilla-ts `select.example.ts` module.
#[derive(Default)]
pub struct SelectExample {
    root: Option<NodeId>,
    select: Option<SelectList>,
    details_text: Option<NodeId>,
}

/// Factory used by the launcher and the standalone binary.
pub fn create() -> Box<dyn ExampleApp> {
    Box::new(SelectExample::default())
}

impl SelectExample {
    /// Renders the detail pane for the currently selected option.
    fn update_details(&mut self, app: &mut App) {
        let Some(node) = self.details_text else {
            return;
        };
        let content = self
            .select
            .as_ref()
            .and_then(SelectList::selected_option)
            .map_or_else(String::new, |option| {
                encode_spans(&[
                    Span::new(option.name.clone()).fg(hex(ACCENT)).bold(),
                    Span::new("\n"),
                    Span::new(option.description.clone()).fg(hex(FOREGROUND)),
                    Span::new("\n"),
                    Span::new(format!("value: {}", option.value)).fg(hex(COMMENT)),
                ])
            });
        set_text(app, node, content);
    }
}

impl ExampleApp for SelectExample {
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
                .padding(1)
                .gap(1),
        );
        self.root = Some(root);

        create_text(
            app,
            root,
            &TextOpts::new(encode_spans(&[Span::new("Select Component Example")
                .fg(hex(ACCENT))
                .bold()]))
            .height(1)
            .shrink(0.0),
        );

        let mut body = PanelOpts::new()
            .direction(FlexDirection::Row)
            .gap(2)
            .grow(1.0)
            .shrink(1.0);
        body.flex_basis = Some(px(0));
        body.min_height = Some(0);
        let body_node = create_panel(app, root, body);

        let list_panel = create_panel(
            app,
            body_node,
            PanelOpts::new()
                .width(px(35))
                .shrink(0.0)
                .overflow(Overflow::Hidden)
                .border(
                    BorderOpts::new(hex(COMMENT))
                        .style(BorderStyle::Dotted)
                        .title(" Menu ")
                        .title_align(TextAlign::Center),
                ),
        );

        let mut list = SelectList::new(
            app,
            list_panel,
            SelectOpts {
                id: "select-example",
                options: menu_options(),
                selected_index: 0,
                visible_rows: MENU_OPTIONS.len(),
                show_description: false,
                show_scroll_indicator: true,
                wrap_selection: false,
                fast_scroll_step: 3,
                colors: SelectColors {
                    text: hex(FOREGROUND),
                    focused_text: hex(BRIGHT_FOREGROUND),
                    selected_text: hex(BRIGHT_FOREGROUND),
                    selected_background: hex(SELECTED_BACKGROUND),
                    description: hex(COMMENT),
                    selected_description: hex(BRIGHT_FOREGROUND),
                    scroll_track: hex(COMMENT),
                    scroll_thumb: hex(MUTED),
                },
            },
        );
        list.focus(app);
        self.select = Some(list);

        let detail_panel = create_panel(
            app,
            body_node,
            PanelOpts::new().grow(1.0).padding(1).gap(1).border(
                BorderOpts::new(hex(COMMENT))
                    .style(BorderStyle::Dotted)
                    .title(" Details ")
                    .title_align(TextAlign::Center),
            ),
        );

        self.details_text = Some(create_text(
            app,
            detail_panel,
            &TextOpts::new("")
                .fg(hex(BRIGHT_FOREGROUND))
                .grow(1.0)
                .wrap(true),
        ));

        create_text(
            app,
            detail_panel,
            &TextOpts::new(encode_spans(&[Span::new(HINT).fg(hex(COMMENT))]))
                .height(1)
                .shrink(0.0),
        );

        self.update_details(app);
    }

    fn destroy(&mut self, app: &mut App) {
        if let Some(root) = self.root.take() {
            app.engine().remove_node(root);
        }
        self.select = None;
        self.details_text = None;
    }

    fn on_key(&mut self, app: &mut App, key: KeyEvent) -> bool {
        let Some(list) = self.select.as_mut() else {
            return false;
        };
        if !list.on_key(app, key) {
            return false;
        }
        let activated = list.take_activated();
        let changed = list.take_selection_changed();
        if activated.is_some() {
            let quit = list
                .selected_option()
                .is_some_and(|option| option.value == "quit");
            if quit {
                app.quit();
            }
        }
        if activated.is_some() || changed.is_some() {
            self.update_details(app);
        }
        true
    }
}
