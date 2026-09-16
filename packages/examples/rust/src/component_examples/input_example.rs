use crate::app::{App, KeyEvent};
use crate::types::ExampleApp;
use crate::widgets::prelude::*;
use bettertui_engine::event_bus::Key;
use bettertui_engine::taffy::{AlignItems, FlexDirection, Gap, LayoutProps, RectValues};
use bettertui_engine::tree::{BorderStyle, Color, NodeId};

/// Input example - Rust port of the vanilla-ts `input.example.ts` module.
///
/// Three single-line fields (name, email, masked password) inside bordered
/// wrappers; `Tab`/`Shift+Tab` cycle focus, `Enter` advances, and the border
/// of the focused field is highlighted. A live status block mirrors every
/// field's value and focus state.
pub struct InputExample {
    root: NodeId,
    inputs: Vec<InputField>,
    wrappers: Vec<NodeId>,
    status: NodeId,
    active: usize,
}

/// Factory used by the launcher and the standalone binary.
pub fn create() -> Box<dyn ExampleApp> {
    Box::new(InputExample {
        root: NodeId::default(),
        inputs: Vec::new(),
        wrappers: Vec::new(),
        status: NodeId::default(),
        active: 0,
    })
}

/// Parses a TS hex color literal into an engine color.
fn hex_color(hex: &str) -> Color {
    Color::parse(hex).expect("valid hex color")
}

/// Re-seeds `hidden: false` through the subtree rooted at `node`.
///
/// `create_panel` derives the node style from `PanelOpts::visible`, whose
/// derived default is `false`; engine styles merge per field, so pushing an
/// explicit `hidden: false` onto every node restores the intended visible
/// state without touching the shared widget kit.
/// Layout matching `create_panel`'s output for a growing bordered wrapper,
/// plus the TS `maxWidth: 40` knob the kit has no option for.
fn wrapper_layout() -> LayoutProps {
    LayoutProps {
        flex_grow: 1.0,
        gap: Some(Gap::uniform(0.0)),
        border: Some(RectValues {
            left: Some(1.0),
            right: Some(1.0),
            top: Some(1.0),
            bottom: Some(1.0),
        }),
        max_width: Some(px(40)),
        ..LayoutProps::default()
    }
}

impl InputExample {
    /// Moves focus to `idx` (clamped), refreshing borders and the status block.
    fn focus_input(&mut self, app: &mut App, idx: usize) {
        let Some(last) = self.inputs.len().checked_sub(1) else {
            return;
        };
        let previous = self.active;
        self.inputs[previous].blur(app);
        let next = idx.min(last);
        self.active = next;
        self.inputs[next].focus(app);
        if let Some(&wrapper) = self.wrappers.get(previous) {
            set_panel_border_color(app, wrapper, hex_color("#414868"));
        }
        if let Some(&wrapper) = self.wrappers.get(next) {
            set_panel_border_color(app, wrapper, hex_color("#7aa2f7"));
        }
        self.update_status(app);
    }

    /// Rewrites the status block from the current field values and focus.
    fn update_status(&self, app: &mut App) {
        let labels = ["Name", "Email", "Password"];
        let mut lines = Vec::new();
        for (i, input) in self.inputs.iter().enumerate() {
            let focus_label = if input.is_focused() {
                "FOCUSED"
            } else {
                "blurred"
            };
            let raw = input.value();
            let display = if i == 2 {
                "*".repeat(raw.chars().count())
            } else {
                raw.to_string()
            };
            let value = if display.is_empty() {
                "(empty)"
            } else {
                display.as_str()
            };
            let line = format!(
                "{}: {} [{}]",
                labels.get(i).copied().unwrap_or("Unknown"),
                value,
                focus_label
            );
            lines.push(encode_spans(&[Span::new(line)
                .fg(hex_color("#a9b1d6"))
                .bold()]));
        }
        let mut content = lines.join("\n");
        content.push_str("\n\n");
        content.push_str(&encode_spans(&[Span::new(
            "Tab / Shift+Tab to navigate  ·  Ctrl+C to quit",
        )
        .fg(hex_color("#565f89"))]));
        set_text(app, self.status, content);
    }
}

impl ExampleApp for InputExample {
    fn run(&mut self, app: &mut App) {
        app.set_background_color(hex_color("#1a1b26"));

        let tree_root = app.root();
        let root = create_panel(
            app,
            tree_root,
            PanelOpts::new()
                .id("input-example-root")
                .direction(FlexDirection::Column)
                .width(pct(100.0))
                .height(pct(100.0))
                .padding(2)
                .gap(1),
        );
        self.root = root;

        create_text(
            app,
            root,
            &TextOpts::new("Input Component Example")
                .fg(hex_color("#7aa2f7"))
                .bold()
                .height(1)
                .shrink(0.0),
        );
        create_text(
            app,
            root,
            &TextOpts::new("─".repeat(60))
                .fg(hex_color("#414868"))
                .height(1)
                .shrink(0.0),
        );

        for (label, placeholder, password) in [
            ("Name", "Enter your full name…", false),
            ("Email", "user@example.com", false),
            ("Password", "At least 8 characters…", true),
        ] {
            let row = create_panel(
                app,
                root,
                PanelOpts::new()
                    .direction(FlexDirection::Row)
                    .gap(1)
                    .align(AlignItems::Center)
                    .shrink(0.0),
            );
            create_text(
                app,
                row,
                &TextOpts {
                    width: Some(px(10)),
                    ..TextOpts::new(format!("{label}:")).fg(hex_color("#a9b1d6"))
                },
            );

            let wrapper = create_panel(
                app,
                row,
                PanelOpts::new()
                    .grow(1.0)
                    .border(BorderOpts::new(hex_color("#414868")).style(BorderStyle::Solid)),
            );
            app.engine().set_layout(wrapper, wrapper_layout());

            let field = InputField::new(
                app,
                wrapper,
                InputOpts {
                    placeholder: placeholder.to_string(),
                    placeholder_color: hex_color("#414868"),
                    text_color: hex_color("#c0caf5"),
                    focused_text_color: hex_color("#ffffff"),
                    cursor_color: hex_color("#7aa2f7"),
                    mask: password.then_some('*'),
                    width: Some(pct(100.0)),
                    ..InputOpts::new()
                },
            );

            self.inputs.push(field);
            self.wrappers.push(wrapper);
        }

        create_text(
            app,
            root,
            &TextOpts::new("─".repeat(60))
                .fg(hex_color("#414868"))
                .height(1)
                .shrink(0.0),
        );

        let status = create_text(
            app,
            root,
            &TextOpts {
                width: Some(px(70)),
                ..TextOpts::new(String::new())
                    .wrap(true)
                    .fg(hex_color("#a9b1d6"))
                    .shrink(0.0)
            },
        );
        self.status = status;

        self.focus_input(app, 0);
    }

    fn destroy(&mut self, app: &mut App) {
        if self.root != NodeId::default() {
            app.engine().remove_node(self.root);
        }
        self.root = NodeId::default();
        self.inputs.clear();
        self.wrappers.clear();
        self.status = NodeId::default();
        self.active = 0;
    }

    fn on_key(&mut self, app: &mut App, key: KeyEvent) -> bool {
        if self.inputs.is_empty() || self.active >= self.inputs.len() {
            return false;
        }
        if self.inputs[self.active].on_key(app, key.clone()) {
            self.update_status(app);
            return true;
        }
        match key.key {
            Key::Tab => {
                if key.modifiers.shift {
                    self.focus_input(app, self.active.saturating_sub(1));
                } else {
                    self.focus_input(app, self.active + 1);
                }
                true
            }
            Key::Enter => {
                self.focus_input(app, self.active + 1);
                true
            }
            _ => false,
        }
    }
}
