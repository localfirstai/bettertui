//! Absolute-positioned button rendering — Rust port of the vanilla-ts
//! `absoluteButton.test.ts` suite.
//!
//! Builds an absolute-positioned panel with a text child directly with the
//! widget kit (as the TS test does), renders headlessly and inspects the
//! decoded terminal grid.

use bettertui_engine::taffy::FlexDirection;
use bettertui_engine::tree::Color;
use bettertui_examples::app::App;
use bettertui_examples::widgets::prelude::*;

const WIDTH: u16 = 40;
const HEIGHT: u16 = 12;

/// Mounts the absolute-positioned button scenario and returns the app.
fn mount() -> App {
    let mut app = App::new_headless(WIDTH, HEIGHT);
    app.set_background_color(Color::parse("#1a1b26").unwrap());

    let root = app.root();
    let button = create_panel(
        &mut app,
        root,
        PanelOpts::new()
            .id("absolute-button")
            .width(px(14))
            .height(px(3))
            .background(Color::rgb(220, 80, 80))
            .border(BorderOpts::new(Color::rgb(255, 255, 255))),
    );
    let layout = crate_layout_for_absolute(8, 4);
    app.engine().set_layout(button, layout);
    create_text(&mut app, button, &{
        let mut opts = TextOpts::new("BOTTOM RIGHT")
            .fg(Color::rgb(255, 255, 255))
            .bold();
        opts.bg = Some(Color::rgb(220, 80, 80));
        opts
    });

    app.draw();
    app
}

fn crate_layout_for_absolute(left: u16, top: u16) -> bettertui_engine::taffy::LayoutProps {
    bettertui_engine::taffy::LayoutProps {
        position: bettertui_engine::taffy::Position::Absolute,
        inset: Some(bettertui_engine::taffy::RectValues {
            left: Some(f32::from(left)),
            top: Some(f32::from(top)),
            right: None,
            bottom: None,
        }),
        direction: FlexDirection::Column,
        ..Default::default()
    }
}

fn screen() -> vt100::Parser {
    let app = mount();
    let mut parser = vt100::Parser::new(HEIGHT, WIDTH, 0);
    parser.process(app.captured_output());
    parser
}

#[test]
fn mounts_without_errors() {
    let _ = mount();
}

#[test]
fn produces_a_non_empty_frame() {
    let app = mount();
    assert!(!app.captured_output().is_empty(), "frame output missing");
}

#[test]
fn renders_bottom_right_text_in_the_frame() {
    let parser = screen();
    let screen = parser.screen();
    let mut contents = String::new();
    for row in 0..HEIGHT {
        for col in 0..WIDTH {
            let cell = screen.cell(row, col).unwrap();
            contents.push(cell.contents().chars().next().unwrap_or(' '));
        }
        contents.push('\n');
    }
    assert!(
        contents.contains("BOTTOM RIGHT"),
        "text not found in frame:\n{contents}"
    );
}

#[test]
fn text_cells_have_red_background_and_white_foreground() {
    let parser = screen();
    let screen = parser.screen();

    let mut found = 0;
    for row in 0..HEIGHT {
        for col in 0..WIDTH {
            let cell = screen.cell(row, col).unwrap();
            if cell.contents() == "B" {
                let fg = cell.fgcolor();
                let bg = cell.bgcolor();
                assert_eq!(fg, vt100::Color::Rgb(255, 255, 255), "white foreground");
                assert_eq!(bg, vt100::Color::Rgb(220, 80, 80), "red background");
                found += 1;
                break;
            }
        }
    }
    assert!(found > 0, "no button cells rendered");
}
