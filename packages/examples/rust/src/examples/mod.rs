//! Layout & composition examples — Rust ports of `src/examples/`.

pub mod input_select_layout;
pub mod layout_system;
pub mod multitab;
pub mod nested_zindex;
pub mod relative_positioning;
pub mod split_footer_image;
pub mod split_footer_plasma_image;
pub mod split_footer_streaming;

use crate::types::ExampleDefinition;

/// Layout & Composition section of the launcher menu (order matches TS).
pub static ALL: &[ExampleDefinition] = &[
    ExampleDefinition {
        name: "Input & Select Layout Demo",
        description: "Interactive layout with input and select elements",
        create: input_select_layout::create,
    },
    ExampleDefinition {
        name: "Layout System Demo",
        description: "Flex layout system with multiple configurations",
        create: layout_system::create,
    },
    ExampleDefinition {
        name: "Nested Z-Index Demo",
        description: "Demonstrates z-index behavior with nested render objects",
        create: nested_zindex::create,
    },
    ExampleDefinition {
        name: "Multi-tab Demo",
        description: "Multi-tab demo with various features",
        create: multitab::create,
    },
    ExampleDefinition {
        name: "Relative Positioning Demo",
        description: "Shows how child positions are relative to their parent containers",
        create: relative_positioning::create,
    },
    ExampleDefinition {
        name: "Split Footer Image Demo",
        description: "Split-footer layout with side-by-side streaming (text/code/markdown) and a live half-block image",
        create: split_footer_image::create,
    },
    ExampleDefinition {
        name: "Split Footer Plasma Image Demo",
        description: "Split-footer layout with side-by-side streaming (text/code/markdown) and a live half-block plasma image that shifts colour with the active scenario",
        create: split_footer_plasma_image::create,
    },
    ExampleDefinition {
        name: "Split Footer Streaming Demo",
        description: "Focused split-footer surface demo for progressive text, code, and markdown scrollback",
        create: split_footer_streaming::create,
    },
];
