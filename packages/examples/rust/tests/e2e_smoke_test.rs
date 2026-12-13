//! Smoke suite — every example binary boots in a real PTY, renders its
//! marker and exits cleanly on Ctrl+C. Rust port of the vanilla-ts
//! `e2e/examples.e2e.ts` suite.

mod e2e_harness;

use e2e_harness::Terminal;
use std::time::Duration;

fn assert_example_boots(name: &str, binary: &str, marker: &str) {
    let mut term = Terminal::spawn(binary, 30, 100);
    let rendered = term.wait_for_text(marker, Duration::from_secs(20));
    if !rendered {
        let artifact = term.capture_artifact(name);
        panic!(
            "example `{name}` did not render marker `{marker}` within 20s (screen captured to {artifact}):\n{}",
            term.text()
        );
    }
    let code = term.send_ctrl_c_and_wait(Duration::from_secs(10));
    if code != Some(0) {
        let artifact = term.capture_artifact(name);
        panic!(
            "example `{name}` did not exit 0 on Ctrl+C (got {code:?}; screen captured to {artifact})"
        );
    }
}

#[test]
fn e2e_smoke_box() {
    assert_example_boots(
        "box_example",
        env!("CARGO_BIN_EXE_box_example"),
        "Box Component Examples",
    );
}

#[test]
fn e2e_smoke_text() {
    assert_example_boots(
        "text_example",
        env!("CARGO_BIN_EXE_text_example"),
        "Text Component Examples",
    );
}

#[test]
fn e2e_smoke_input() {
    assert_example_boots(
        "input_example",
        env!("CARGO_BIN_EXE_input_example"),
        "Input Component Example",
    );
}

#[test]
fn e2e_smoke_select() {
    assert_example_boots(
        "select_example",
        env!("CARGO_BIN_EXE_select_example"),
        "Select Component Example",
    );
}

#[test]
fn e2e_smoke_slider() {
    assert_example_boots(
        "slider_example",
        env!("CARGO_BIN_EXE_slider_example"),
        "Slider Component Example",
    );
}

#[test]
fn e2e_smoke_tab_select() {
    assert_example_boots(
        "tab_select_example",
        env!("CARGO_BIN_EXE_tab_select_example"),
        "TabSelect Example",
    );
}

#[test]
fn e2e_smoke_scroll_box() {
    assert_example_boots(
        "scroll_box_example",
        env!("CARGO_BIN_EXE_scroll_box_example"),
        "ScrollBox Component Example",
    );
}

#[test]
fn e2e_smoke_canvas() {
    assert_example_boots(
        "canvas_example",
        env!("CARGO_BIN_EXE_canvas_example"),
        "BetterTUI App Shell",
    );
}

#[test]
fn e2e_smoke_textarea() {
    assert_example_boots(
        "textarea_example",
        env!("CARGO_BIN_EXE_textarea_example"),
        "Textarea Component Example",
    );
}

#[test]
fn e2e_smoke_text_node() {
    assert_example_boots(
        "text_node_example",
        env!("CARGO_BIN_EXE_text_node_example"),
        "TextNode Component Example",
    );
}

#[test]
fn e2e_smoke_input_select_layout() {
    assert_example_boots(
        "input_select_layout",
        env!("CARGO_BIN_EXE_input_select_layout"),
        "Input",
    );
}

#[test]
fn e2e_smoke_layout_system() {
    assert_example_boots(
        "layout_system",
        env!("CARGO_BIN_EXE_layout_system"),
        "Horizontal Layout",
    );
}

#[test]
fn e2e_smoke_nested_zindex() {
    assert_example_boots(
        "nested_zindex",
        env!("CARGO_BIN_EXE_nested_zindex"),
        "Group A",
    );
}

#[test]
fn e2e_smoke_multitab() {
    assert_example_boots("multitab", env!("CARGO_BIN_EXE_multitab"), "Typography");
}

#[test]
fn e2e_smoke_relative_positioning() {
    assert_example_boots(
        "relative_positioning",
        env!("CARGO_BIN_EXE_relative_positioning"),
        "Parent A",
    );
}

#[test]
fn e2e_smoke_split_footer_image() {
    assert_example_boots(
        "split_footer_image",
        env!("CARGO_BIN_EXE_split_footer_image"),
        "Split Footer",
    );
}

#[test]
fn e2e_smoke_split_footer_plasma_image() {
    assert_example_boots(
        "split_footer_plasma_image",
        env!("CARGO_BIN_EXE_split_footer_plasma_image"),
        "Plasma",
    );
}

#[test]
fn e2e_smoke_split_footer_streaming() {
    assert_example_boots(
        "split_footer_streaming",
        env!("CARGO_BIN_EXE_split_footer_streaming"),
        "Split Footer",
    );
}
