import { BoxExample } from "../component-examples/BoxExample";
import { CanvasExample } from "../component-examples/CanvasExample";
import { InputExample } from "../component-examples/InputExample";
import { ScrollBoxExample } from "../component-examples/ScrollBoxExample";
import { SelectExample } from "../component-examples/SelectExample";
import { SliderExample } from "../component-examples/SliderExample";
import { TabSelectExample } from "../component-examples/TabSelectExample";
import { TextareaExample } from "../component-examples/TextareaExample";
import { TextExample } from "../component-examples/TextExample";
import { TextNodeExample } from "../component-examples/TextNodeExample";
import { InputSelectLayoutExample } from "../examples/InputSelectLayoutExample";
import { LayoutSystemExample } from "../examples/LayoutSystemExample";
import { MultitabExample } from "../examples/MultitabExample";
import { NestedZIndexExample } from "../examples/NestedZIndexExample";
import { RelativePositioningExample } from "../examples/RelativePositioningExample";
import { SplitFooterImageExample } from "../examples/SplitFooterImageExample";
import { SplitFooterPlasmaImageExample } from "../examples/SplitFooterPlasmaImageExample";
import { SplitFooterStreamingExample } from "../examples/SplitFooterStreamingExample";
import type { ExampleDefinition, ExampleSection } from "../types/exampleList.types";

function section(category: string, examples: readonly ExampleDefinition[]): ExampleSection {
  return { category, examples };
}

export const EXAMPLE_SECTIONS: ExampleSection[] = [
  section("Components", [
    {
      name: "Box — Layouts",
      description: "Flexbox containers: row/column, centered, bordered, titled, absolute",
      Component: BoxExample,
    },
    {
      name: "Text — Styled Content",
      description: "Styled text: color helpers, wrapping, truncation, live TextNode updates",
      Component: TextExample,
    },
    {
      name: "Input — Text Field",
      description: "Single-line input with cursor, placeholder, password masking and events",
      Component: InputExample,
    },
    {
      name: "Select — List Picker",
      description: "Keyboard-navigable list with descriptions and a detail pane",
      Component: SelectExample,
    },
    {
      name: "Slider — Range Input",
      description: "Horizontal and vertical sliders with live value display",
      Component: SliderExample,
    },
    {
      name: "TabSelect — Tab Navigation",
      description: "Horizontal tab bar with underline and content pane switching",
      Component: TabSelectExample,
    },
    {
      name: "ScrollBox — Scrollable List",
      description: "Scrollable container with column headers and dynamic row insertion",
      Component: ScrollBoxExample,
    },
    {
      name: "Canvas (Screen) — App Shell",
      description: "Full-viewport layout with header, sidebar, body and footer slots",
      Component: CanvasExample,
    },
    {
      name: "Textarea — Multi-line Editor",
      description: "Multi-line text editor with word-wrap, cursor and live character stats",
      Component: TextareaExample,
    },
    {
      name: "TextNode — Rich Inline Markup",
      description: "Composable styled-text nodes: nesting, attributes, live mutations",
      Component: TextNodeExample,
    },
  ]),
  section("Layout & Composition", [
    {
      name: "Input & Select Layout Demo",
      description: "Interactive layout with input and select elements",
      Component: InputSelectLayoutExample,
    },
    {
      name: "Layout System Demo",
      description: "Flex layout system with multiple configurations",
      Component: LayoutSystemExample,
    },
    {
      name: "Nested Z-Index Demo",
      description: "Demonstrates z-index behavior with nested render objects",
      Component: NestedZIndexExample,
    },
    {
      name: "Multi-tab Demo",
      description: "Multi-tab demo with various features",
      Component: MultitabExample,
    },
    {
      name: "Relative Positioning Demo",
      description: "Shows how child positions are relative to their parent containers",
      Component: RelativePositioningExample,
    },
    {
      name: "Split Footer Image Demo",
      description:
        "Split-footer layout with side-by-side streaming (text/code/markdown) and a live half-block image",
      Component: SplitFooterImageExample,
    },
    {
      name: "Split Footer Plasma Image Demo",
      description:
        "Split-footer layout with side-by-side streaming (text/code/markdown) and a live half-block plasma image that shifts colour with the active scenario",
      Component: SplitFooterPlasmaImageExample,
    },
    {
      name: "Split Footer Streaming Demo",
      description:
        "Focused split-footer surface demo for progressive text, code, and markdown scrollback",
      Component: SplitFooterStreamingExample,
    },
  ]),
];

export interface RegisteredExample extends ExampleDefinition {
  category: string;
}

export const examples: RegisteredExample[] = EXAMPLE_SECTIONS.flatMap(({ category, examples }) =>
  examples.map((example) => ({ ...example, category })),
);
