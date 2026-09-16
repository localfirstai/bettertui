//! Smoke suite — every example binary boots in a real PTY, renders its
//! marker and exits cleanly on Ctrl+C. Rust port of the vanilla-ts
//! `e2e/examples.e2e.ts` suite.

mod e2e_harness;

use e2e_harness::{Terminal, bin_path, capture_artifact};
use std::time::Duration;

/// (binary name, marker text that must appear once the example rendered)
const EXAMPLES: &[(&str, &str)] = &[
    ("box_example", "Box Component Examples"),
    ("text_example", "Text Component Examples"),
    ("input_example", "Input Component Example"),
    ("select_example", "Select Component Example"),
    ("slider_example", "Slider Component Example"),
    ("tab_select_example", "TabSelect Example"),
    ("scroll_box_example", "ScrollBox Component Example"),
    ("canvas_example", "BetterTUI App Shell"),
    ("textarea_example", "Textarea Component Example"),
    ("text_node_example", "TextNode Component Example"),
    ("input_select_layout", "Input"),
    ("layout_system", "Horizontal Layout"),
    ("nested_zindex", "Group A"),
    ("multitab", "Typography"),
    ("relative_positioning", "Parent A"),
    ("split_footer_image", "Split Footer"),
    ("split_footer_plasma_image", "Plasma"),
    ("split_footer_streaming", "Split Footer"),
];

fn assert_example_boots(name: &str, marker: &str) {
    let mut term = Terminal::spawn(&bin_path(name), 30, 100);
    let rendered = term.wait_for_text(marker, Duration::from_secs(20));
    if !rendered {
        let artifact = capture_artifact(name, &[]);
        panic!(
            "example `{name}` did not render marker `{marker}` within 20s (screen captured to {artifact})"
        );
    }
    let code = term.send_ctrl_c_and_wait(Duration::from_secs(10));
    assert_eq!(code, Some(0), "example `{name}` did not exit 0 on Ctrl+C");
}

#[test]
fn e2e_smoke_box() {
    let (name, marker) = EXAMPLES[0];
    assert_example_boots(name, marker);
}

#[test]
fn e2e_smoke_text() {
    let (name, marker) = EXAMPLES[1];
    assert_example_boots(name, marker);
}

#[test]
fn e2e_smoke_input() {
    let (name, marker) = EXAMPLES[2];
    assert_example_boots(name, marker);
}

#[test]
fn e2e_smoke_select() {
    let (name, marker) = EXAMPLES[3];
    assert_example_boots(name, marker);
}

#[test]
fn e2e_smoke_slider() {
    let (name, marker) = EXAMPLES[4];
    assert_example_boots(name, marker);
}

#[test]
fn e2e_smoke_tab_select() {
    let (name, marker) = EXAMPLES[5];
    assert_example_boots(name, marker);
}

#[test]
fn e2e_smoke_scroll_box() {
    let (name, marker) = EXAMPLES[6];
    assert_example_boots(name, marker);
}

#[test]
fn e2e_smoke_canvas() {
    let (name, marker) = EXAMPLES[7];
    assert_example_boots(name, marker);
}

#[test]
fn e2e_smoke_textarea() {
    let (name, marker) = EXAMPLES[8];
    assert_example_boots(name, marker);
}

#[test]
fn e2e_smoke_text_node() {
    let (name, marker) = EXAMPLES[9];
    assert_example_boots(name, marker);
}

#[test]
fn e2e_smoke_input_select_layout() {
    let (name, marker) = EXAMPLES[10];
    assert_example_boots(name, marker);
}

#[test]
fn e2e_smoke_layout_system() {
    let (name, marker) = EXAMPLES[11];
    assert_example_boots(name, marker);
}

#[test]
fn e2e_smoke_nested_zindex() {
    let (name, marker) = EXAMPLES[12];
    assert_example_boots(name, marker);
}

#[test]
fn e2e_smoke_multitab() {
    let (name, marker) = EXAMPLES[13];
    assert_example_boots(name, marker);
}

#[test]
fn e2e_smoke_relative_positioning() {
    let (name, marker) = EXAMPLES[14];
    assert_example_boots(name, marker);
}

#[test]
fn e2e_smoke_split_footer_image() {
    let (name, marker) = EXAMPLES[15];
    assert_example_boots(name, marker);
}

#[test]
fn e2e_smoke_split_footer_plasma_image() {
    let (name, marker) = EXAMPLES[16];
    assert_example_boots(name, marker);
}

#[test]
fn e2e_smoke_split_footer_streaming() {
    let (name, marker) = EXAMPLES[17];
    assert_example_boots(name, marker);
}
