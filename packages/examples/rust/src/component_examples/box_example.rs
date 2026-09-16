use crate::app::App;
use crate::types::ExampleApp;
use crate::widgets::prelude::*;
use bettertui_engine::taffy::{
    AlignItems, FlexDirection, JustifyContent, LayoutProps, Position, RectValues,
};
use bettertui_engine::text::TextAlign;
use bettertui_engine::tree::{BorderStyle, Color, NodeId};

/// Box example - Rust port of the vanilla-ts `box.example.ts` module.
///
/// Deviations from the TS source, forced by the engine vocabulary: the border
/// styles have no `thick` or `ascii` variants and fall back to
/// [`BorderStyle::Solid`], while TS `round` maps to [`BorderStyle::Dotted`].
/// The titled panel's decorative bottom title is drawn with an
/// absolute-positioned text node that follows the panel's computed layout.
pub struct BoxExample {
    root: NodeId,
    titled: NodeId,
    overlay: NodeId,
    overlay_pos: Option<(u16, u16)>,
}

/// Factory used by the launcher and the standalone binary.
pub fn create() -> Box<dyn ExampleApp> {
    Box::new(BoxExample {
        root: NodeId::default(),
        titled: NodeId::default(),
        overlay: NodeId::default(),
        overlay_pos: None,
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
impl ExampleApp for BoxExample {
    fn run(&mut self, app: &mut App) {
        app.set_background_color(hex_color("#1a1b26"));

        let tree_root = app.root();
        let root = create_panel(
            app,
            tree_root,
            PanelOpts::new()
                .id("box-example-root")
                .direction(FlexDirection::Column)
                .width(pct(100.0))
                .height(pct(100.0))
                .padding(1)
                .gap(1),
        );
        self.root = root;

        create_text(
            app,
            root,
            &TextOpts::new("Box Component Examples")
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

        let row_section = create_panel(
            app,
            root,
            PanelOpts::new()
                .id("row-section")
                .direction(FlexDirection::Column)
                .shrink(0.0),
        );
        create_text(
            app,
            row_section,
            &TextOpts::new("1. Row layout with gap")
                .fg(hex_color("#565f89"))
                .height(1),
        );

        let row_box = create_panel(
            app,
            row_section,
            PanelOpts::new()
                .id("row-box")
                .direction(FlexDirection::Row)
                .gap(2)
                .height(px(5))
                .shrink(0.0),
        );
        for (label, color, grow) in [
            ("flexGrow: 1", "#9ece6a", 1.0),
            ("flexGrow: 2", "#e0af68", 2.0),
            ("flexGrow: 1", "#bb9af7", 1.0),
        ] {
            let cell = create_panel(
                app,
                row_box,
                PanelOpts::new()
                    .grow(grow)
                    .justify(JustifyContent::Center)
                    .align(AlignItems::Center)
                    .border(BorderOpts::new(hex_color(color)).style(BorderStyle::Solid)),
            );
            create_text(app, cell, &TextOpts::new(label).fg(hex_color(color)));
        }

        let center_section = create_panel(
            app,
            root,
            PanelOpts::new()
                .id("center-section")
                .direction(FlexDirection::Column)
                .shrink(0.0),
        );
        create_text(
            app,
            center_section,
            &TextOpts::new("2. Centered content")
                .fg(hex_color("#565f89"))
                .height(1),
        );

        let centered_box = create_panel(
            app,
            center_section,
            PanelOpts::new()
                .id("centered-box")
                .height(px(5))
                .justify(JustifyContent::Center)
                .align(AlignItems::Center)
                .border(BorderOpts::new(hex_color("#7aa2f7")).style(BorderStyle::Dotted))
                .background(hex_color("#24283b"))
                .shrink(0.0),
        );
        create_text(
            app,
            centered_box,
            &TextOpts::new("Centered!").fg(hex_color("#c0caf5")).bold(),
        );

        let border_section = create_panel(
            app,
            root,
            PanelOpts::new()
                .id("border-section")
                .direction(FlexDirection::Column)
                .shrink(0.0),
        );
        create_text(
            app,
            border_section,
            &TextOpts::new("3. Border styles")
                .fg(hex_color("#565f89"))
                .height(1),
        );

        let borders_row = create_panel(
            app,
            border_section,
            PanelOpts::new()
                .id("borders-row")
                .direction(FlexDirection::Row)
                .gap(2)
                .height(px(4))
                .shrink(0.0),
        );
        for (label, style) in [
            ("single", BorderStyle::Solid),
            ("double", BorderStyle::Double),
            ("round", BorderStyle::Dotted),
            ("thick", BorderStyle::Solid),
            ("dashed", BorderStyle::Dashed),
            ("ascii", BorderStyle::Solid),
        ] {
            let cell = create_panel(
                app,
                borders_row,
                PanelOpts::new()
                    .grow(1.0)
                    .justify(JustifyContent::Center)
                    .align(AlignItems::Center)
                    .border(BorderOpts::new(hex_color("#565f89")).style(style)),
            );
            create_text(app, cell, &TextOpts::new(label).fg(hex_color("#a9b1d6")));
        }

        let titled_section = create_panel(
            app,
            root,
            PanelOpts::new()
                .id("titled-section")
                .direction(FlexDirection::Column)
                .shrink(0.0),
        );
        create_text(
            app,
            titled_section,
            &TextOpts::new("4. Titled border")
                .fg(hex_color("#565f89"))
                .height(1),
        );

        let titled_box = create_panel(
            app,
            titled_section,
            PanelOpts::new()
                .id("titled-box")
                .height(px(5))
                .border(
                    BorderOpts::new(hex_color("#e0af68"))
                        .style(BorderStyle::Dotted)
                        .title(" Panel Title ")
                        .title_align(TextAlign::Center)
                        .bottom_title(" press q to return "),
                )
                .padding(1)
                .direction(FlexDirection::Column)
                .gap(1)
                .shrink(0.0),
        );
        create_text(
            app,
            titled_box,
            &TextOpts::new("Content inside a titled panel.").fg(hex_color("#c0caf5")),
        );
        create_text(
            app,
            titled_box,
            &TextOpts::new("Bottom title shows below.").fg(hex_color("#a9b1d6")),
        );

        let mut overlay = TextOpts::new(" press q to return ").fg(hex_color("#e0af68"));
        overlay.absolute = Some((0, 0));
        self.overlay = create_text(app, tree_root, &overlay);
        self.titled = titled_box;
        self.overlay_pos = None;

        app.request_render();
    }

    fn destroy(&mut self, app: &mut App) {
        if self.overlay != NodeId::default() {
            app.engine().remove_node(self.overlay);
        }
        if self.root != NodeId::default() {
            app.engine().remove_node(self.root);
        }
        self.root = NodeId::default();
        self.titled = NodeId::default();
        self.overlay = NodeId::default();
        self.overlay_pos = None;
    }

    fn on_tick(&mut self, app: &mut App) {
        if self.titled == NodeId::default() || self.overlay == NodeId::default() {
            return;
        }
        let Some(layout) = app.absolute_layout_of(self.titled) else {
            return;
        };
        let x = layout.x.saturating_add(1);
        let y = layout.y.saturating_add(layout.height).saturating_sub(1);
        if self.overlay_pos == Some((x, y)) {
            return;
        }
        self.overlay_pos = Some((x, y));
        app.engine().set_layout(
            self.overlay,
            LayoutProps {
                position: Position::Absolute,
                inset: Some(RectValues {
                    left: Some(f32::from(x)),
                    top: Some(f32::from(y)),
                    right: None,
                    bottom: None,
                }),
                ..LayoutProps::default()
            },
        );
        app.request_render();
    }
}
