//! Tests for the nested z-index demo — Rust port of the vanilla-ts
//! `nestedZindex.example.test.ts` suite.
//!
//! Rendering strategy mirrors the TS tests: styles and layout are applied
//! synchronously in `run()`, so a single headless `draw()` produces a full
//! ANSI frame; text content and z-index values are asserted via the arena.

use bettertui_engine::event_bus::{Key, KeyEvent};
use bettertui_engine::tree::NodeArena;
use bettertui_examples::app::App;
use bettertui_examples::examples::nested_zindex::create;
use bettertui_examples::rich::strip_ansi;

const WIDTH: u16 = 100;
const HEIGHT: u16 = 30;

fn strip(bytes: &[u8]) -> String {
    strip_ansi(&String::from_utf8_lossy(bytes))
}

/// Finds the first node with the given `id` attribute.
fn find_by_id(arena: &NodeArena, id: &str) -> Option<bettertui_engine::tree::NodeId> {
    arena
        .iter()
        .find(|(_, node)| node.attributes.get("id").is_some_and(|value| value == id))
        .map(|(key, _)| key)
}

fn z_of(arena: &NodeArena, id: &str) -> Option<i32> {
    find_by_id(arena, id).map(|key| arena.get(key).unwrap().transform.z_index)
}

#[test]
fn mounts_without_errors() {
    let mut app = App::new_headless(WIDTH, HEIGHT);
    let mut example = create();
    example.run(&mut app);
    example.destroy(&mut app);
}

#[test]
fn creates_three_parent_groups_in_the_tree() {
    let mut app = App::new_headless(WIDTH, HEIGHT);
    let mut example = create();
    example.run(&mut app);

    for id in ["parent-group-a", "parent-group-b", "parent-group-c"] {
        assert!(
            find_by_id(app.engine().arena(), id).is_some(),
            "missing group {id}"
        );
    }

    example.destroy(&mut app);
}

#[test]
fn creates_child_boxes_inside_every_parent_group() {
    let mut app = App::new_headless(WIDTH, HEIGHT);
    let mut example = create();
    example.run(&mut app);

    let arena = app.engine().arena();
    for group in ["parent-group-a", "parent-group-b", "parent-group-c"] {
        let group_node = find_by_id(arena, group).expect("group node");
        let children = arena.get(group_node).unwrap().children.len();
        assert!(children > 0, "group {group} has no children");
    }

    example.destroy(&mut app);
}

#[test]
fn parent_groups_have_the_correct_initial_z_index_values() {
    let mut app = App::new_headless(WIDTH, HEIGHT);
    let mut example = create();
    example.run(&mut app);

    assert_eq!(z_of(app.engine().arena(), "parent-group-a"), Some(100));
    assert_eq!(z_of(app.engine().arena(), "parent-group-b"), Some(50));
    assert_eq!(z_of(app.engine().arena(), "parent-group-c"), Some(20));

    example.destroy(&mut app);
}

#[test]
fn produces_a_non_trivial_ansi_frame() {
    let mut app = App::new_headless(WIDTH, HEIGHT);
    let mut example = create();
    example.run(&mut app);

    app.draw();
    let plain = strip(app.captured_output());
    assert!(plain.len() > 200, "frame too small: {} chars", plain.len());
    assert!(plain.contains("Group A"), "frame should show group titles");

    example.destroy(&mut app);
}

#[test]
fn destroy_cleans_up_and_rerun_works() {
    let mut app = App::new_headless(WIDTH, HEIGHT);
    let mut example = create();

    example.run(&mut app);
    example.destroy(&mut app);
    example.run(&mut app);
    example.destroy(&mut app);

    assert!(
        find_by_id(app.engine().arena(), "parent-group-a").is_none(),
        "groups removed after destroy"
    );
}

#[test]
fn groups_remain_visible_after_z_index_animation_tick() {
    let mut app = App::new_headless(WIDTH, HEIGHT);
    let mut example = create();
    example.run(&mut app);

    for _ in 0..8 {
        example.on_tick(&mut app);
    }
    let key = KeyEvent::new(Key::Character(' '), app.root());
    example.on_key(&mut app, key);

    let arena = app.engine().arena();
    for id in ["parent-group-a", "parent-group-b", "parent-group-c"] {
        assert!(
            find_by_id(arena, id).is_some(),
            "group {id} lost after animation tick"
        );
    }

    example.destroy(&mut app);
}
