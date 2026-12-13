/**
 * Smoke tests: every launcher example must mount, render, and show its key
 * content in a 100x34 test terminal.
 *
 * The examples are React trees rendered through `createRoot` on top of a test
 * renderer. The engine emits cursor-positioned ANSI, so assertions poll against
 * a plain-text grid decoded by `toGrid` rather than waiting on fixed sleeps.
 */

import type { TestRendererSetup } from "@bettertui/core";
import { createTestRenderer } from "@bettertui/core";
import { createRoot } from "@bettertui/react";
import type { ReactElement } from "react";
import { describe, expect, it } from "vitest";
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
import { toGrid } from "../lib/ansiGrid";

const W = 100;
const H = 34;

/**
 * Mount `element`, render on each poll tick, and assert every `expected`
 * string or pattern appears in the accumulated decoded grid before unmounting.
 */
async function expectExampleRenders(
  element: ReactElement,
  expected: ReadonlyArray<string | RegExp>,
): Promise<void> {
  const setup: TestRendererSetup = await createTestRenderer({
    width: W,
    height: H,
  });
  const { renderer, cleanup, stdout } = setup;
  const root = createRoot(renderer);
  const frames: string[] = [];

  try {
    root.render(element);
    await expect
      .poll(
        () => {
          stdout.clear();
          renderer.renderFull();
          frames.push(toGrid(stdout.getOutput(), W, H).join("\n"));
          const combined = frames.join("\n");
          return expected.every((matcher) =>
            typeof matcher === "string" ? combined.includes(matcher) : matcher.test(combined),
          );
        },
        { timeout: 4_000, interval: 40 },
      )
      .toBe(true);
  } finally {
    root.unmount();
    await Promise.resolve();
    cleanup();
  }
}

describe("component examples render", () => {
  it("Box shows layouts", async () => {
    await expectExampleRenders(<BoxExample />, ["Box"]);
  });

  it("Text shows styled content", async () => {
    await expectExampleRenders(<TextExample />, ["Text"]);
  });

  it("Input shows text field", async () => {
    await expectExampleRenders(<InputExample />, ["Input"]);
  });

  it("Select shows list picker", async () => {
    await expectExampleRenders(<SelectExample />, ["Select"]);
  });

  it("Slider shows range input", async () => {
    await expectExampleRenders(<SliderExample />, ["Slider"]);
  });

  it("TabSelect shows tab navigation", async () => {
    await expectExampleRenders(<TabSelectExample />, ["TabSelect"]);
  });

  it("ScrollBox shows scrollable list", async () => {
    await expectExampleRenders(<ScrollBoxExample />, ["ScrollBox"]);
  });

  it("Canvas shows app shell", async () => {
    await expectExampleRenders(<CanvasExample />, ["Dashboard", "Projects"]);
  });

  it("Textarea shows multi-line editor", async () => {
    await expectExampleRenders(<TextareaExample />, ["Textarea"]);
  });

  it("TextNode shows rich inline markup", async () => {
    await expectExampleRenders(<TextNodeExample />, ["TextNode"]);
  });
});

describe("layout & composition examples render", () => {
  it("InputSelectLayout shows selects and input", async () => {
    await expectExampleRenders(<InputSelectLayoutExample />, [
      " INPUT & SELECT LAYOUT",
      "focus:",
      " Color ",
      " Size ",
    ]);
  });

  it("LayoutSystem cycles demos", async () => {
    await expectExampleRenders(<LayoutSystemExample />, ["Horizontal Layout", "SPACE: next"]);
  });

  it("NestedZIndex shows groups", async () => {
    await expectExampleRenders(<NestedZIndexExample />, [
      "Nested Render Objects & Z-Index Demo",
      /Group A {2}\(z=\d+\)/,
    ]);
  });

  it("Multitab shows tab groups", async () => {
    await expectExampleRenders(<MultitabExample />, ["Multi-Tab Demo", "Component Showcase"]);
  });

  it("RelativePositioning shows stage chrome", async () => {
    await expectExampleRenders(<RelativePositioningExample />, [
      "Relative Positioning Demo",
      "Static Parent (doesn't move)",
      /Parent B Position: \(\d+, \d+\)/,
    ]);
  });

  it("SplitFooterImage shows image demo", async () => {
    await expectExampleRenders(<SplitFooterImageExample />, ["Split Footer"]);
  });

  it("SplitFooterPlasmaImage shows plasma demo", async () => {
    await expectExampleRenders(<SplitFooterPlasmaImageExample />, ["MODE", "KEYS"]);
  });

  it("SplitFooterStreaming shows streaming demo", async () => {
    await expectExampleRenders(<SplitFooterStreamingExample />, ["MODE", "SCENE"]);
  });
});
