//! Component examples — Rust ports of `src/component-examples/`.

pub mod box_example;
pub mod canvas_example;
pub mod input_example;
pub mod scroll_box_example;
pub mod select_example;
pub mod slider_example;
pub mod tab_select_example;
pub mod text_example;
pub mod text_node_example;
pub mod textarea_example;

use crate::types::ExampleDefinition;

/// Component section of the launcher menu (order matches the TS launcher).
pub static ALL: &[ExampleDefinition] = &[
    ExampleDefinition {
        name: "Box — Layouts",
        description: "Flexbox containers: row/column, centered, bordered, titled, absolute",
        create: box_example::create,
    },
    ExampleDefinition {
        name: "Text — Styled Content",
        description: "Styled text: color helpers, wrapping, truncation, live TextNode updates",
        create: text_example::create,
    },
    ExampleDefinition {
        name: "Input — Text Field",
        description: "Single-line input with cursor, placeholder, password masking and events",
        create: input_example::create,
    },
    ExampleDefinition {
        name: "Select — List Picker",
        description: "Keyboard-navigable list with descriptions and a detail pane",
        create: select_example::create,
    },
    ExampleDefinition {
        name: "Slider — Range Input",
        description: "Horizontal and vertical sliders with live value display",
        create: slider_example::create,
    },
    ExampleDefinition {
        name: "TabSelect — Tab Navigation",
        description: "Horizontal tab bar with underline and content pane switching",
        create: tab_select_example::create,
    },
    ExampleDefinition {
        name: "ScrollBox — Scrollable List",
        description: "Scrollable container with column headers and dynamic row insertion",
        create: scroll_box_example::create,
    },
    ExampleDefinition {
        name: "Canvas (Screen) — App Shell",
        description: "Full-viewport layout with header, sidebar, body and footer slots",
        create: canvas_example::create,
    },
    ExampleDefinition {
        name: "Textarea — Multi-line Editor",
        description: "Multi-line text editor with word-wrap, cursor and live character stats",
        create: textarea_example::create,
    },
    ExampleDefinition {
        name: "TextNode — Rich Inline Markup",
        description: "Composable styled-text nodes: nesting, attributes, live mutations",
        create: text_node_example::create,
    },
];
