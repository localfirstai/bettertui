/**
 * React registry: the 18 examples registered in
 * `src/launcher/exampleRegistry.ts`, in launcher order. Each entry pairs the
 * registry index used for keyboard navigation with a stable on-screen marker.
 */

export interface ReactExample {
  /** Short id used in test names. */
  id: string;
  /** 0-based index in the launcher registry. */
  index: number;
  /** Marker text the example must render. */
  marker: string;
}

export const REACT_EXAMPLES: readonly ReactExample[] = [
  { id: "box", index: 0, marker: "Box Component Examples" },
  { id: "text", index: 1, marker: "Text Component Examples" },
  { id: "input", index: 2, marker: "Input Component Example" },
  { id: "select", index: 3, marker: "Select Component Example" },
  { id: "slider", index: 4, marker: "Slider Component Example" },
  { id: "tabSelect", index: 5, marker: "Project: BetterTUI" },
  { id: "scrollBox", index: 6, marker: "ScrollBox Component Example" },
  { id: "canvas", index: 7, marker: "Welcome back!" },
  { id: "textarea", index: 8, marker: "Textarea Component Example" },
  { id: "textNode", index: 9, marker: "TextNode Component Example" },
  { id: "inputSelectLayout", index: 10, marker: "INPUT & SELECT LAYOUT" },
  { id: "layoutSystem", index: 11, marker: "Horizontal Layout" },
  {
    id: "nestedZindex",
    index: 12,
    marker: "Nested Render Objects & Z-Index Demo",
  },
  { id: "multitab", index: 13, marker: "Typography" },
  { id: "relativePositioning", index: 14, marker: "Demo - Child positions" },
  {
    id: "splitFooterImage",
    index: 15,
    marker: "PNG Decoding via Node.js zlib",
  },
  { id: "splitFooterPlasmaImage", index: 16, marker: "Live Plasma Image" },
  {
    id: "splitFooterStreaming",
    index: 17,
    marker: "Split Footer Surface Streaming Demo",
  },
];
