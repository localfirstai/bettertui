/**
 * The 18 active examples registered in `src/index.ts` (Components +
 * Layout & Composition sections). Each entry pairs the shell command that
 * boots the example standalone under Bun with a stable on-screen marker.
 *
 * Markers must be rendered `Text` content near the top of the screen —
 * border titles and ASCII-art titles are not reliably matchable.
 */

export interface VanillaExample {
  /** Short id used in test names. */
  id: string;
  /** Module path under src/, also used as the Bun entrypoint. */
  modulePath: string;
  /** Marker text the example must render at the top of the screen. */
  marker: string;
}

export const VANILLA_EXAMPLES: readonly VanillaExample[] = [
  {
    id: "box",
    modulePath: "src/component-examples/box.example.ts",
    marker: "Box Component Examples",
  },
  {
    id: "text",
    modulePath: "src/component-examples/text.example.ts",
    marker: "Plain text — no styling applied.",
  },
  {
    id: "input",
    modulePath: "src/component-examples/input.example.ts",
    marker: "Name",
  },
  {
    id: "select",
    modulePath: "src/component-examples/select.example.ts",
    marker: "Select Component Example",
  },
  {
    id: "slider",
    modulePath: "src/component-examples/slider.example.ts",
    marker: "Volume",
  },
  {
    id: "tabSelect",
    modulePath: "src/component-examples/tabSelect.example.ts",
    marker: "Overview",
  },
  {
    id: "scrollBox",
    modulePath: "src/component-examples/scrollBox.example.ts",
    marker: "Status",
  },
  {
    id: "canvas",
    modulePath: "src/component-examples/canvas.example.ts",
    marker: "Welcome back!",
  },
  {
    id: "textarea",
    modulePath: "src/component-examples/textarea.example.ts",
    marker: "Textarea Component Example",
  },
  {
    id: "textNode",
    modulePath: "src/component-examples/textNode.example.ts",
    marker: "TextNode Component Example",
  },
  {
    id: "inputSelectLayout",
    modulePath: "src/examples/inputSelectLayout.example.ts",
    marker: "Crimson",
  },
  {
    id: "layoutSystem",
    modulePath: "src/examples/layoutSystem.example.ts",
    marker: "SIDEBAR",
  },
  {
    id: "nestedZindex",
    modulePath: "src/examples/nestedZindex.example.ts",
    marker: "Nested Render Objects & Z-Index Demo",
  },
  {
    id: "multitab",
    modulePath: "src/examples/multitab.example.ts",
    marker: "Navigate Tabs",
  },
  {
    id: "relativePositioning",
    modulePath: "src/examples/relativePositioning.example.ts",
    marker: "Relative Positioning Demo - Child positions are relative to parent",
  },
  {
    id: "splitFooterImage",
    modulePath: "src/examples/splitFooterImage.example.ts",
    marker: "PNG Decoding via Node.js zlib",
  },
  {
    id: "splitFooterPlasmaImage",
    modulePath: "src/examples/splitFooterPlasmaImage.example.ts",
    marker: "Live Plasma Image",
  },
  {
    id: "splitFooterStreaming",
    modulePath: "src/examples/splitFooterStreaming.example.ts",
    marker: "Split Footer Surface Streaming Demo",
  },
];

/** Shell command that boots an example standalone under Bun. */
export function bunCommand(modulePath: string): string {
  return `bun ${modulePath}`;
}

/** Shell command that boots an example through the Bun-free tsx runner. */
export function runnerCommand(modulePath: string): string {
  return `./node_modules/.bin/tsx scripts/e2e-run.ts ${modulePath}`;
}
