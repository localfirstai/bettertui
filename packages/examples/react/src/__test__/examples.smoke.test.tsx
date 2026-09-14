/**
 * Smoke tests: every launcher example must mount, render, and show its key
 * content in a 100x34 test terminal.
 *
 * Rendering strategy
 * ──────────────────
 * The examples are React trees rendered through `createRoot` on top of a
 * test renderer. The engine emits cursor-positioned ANSI, so assertions run
 * against a plain-text grid decoded by `toGrid` rather than raw output.
 *
 * Animated examples (layout system, relative positioning, split-footer
 * demos) change what is visible over time, so their assertions target
 * stable UI chrome (headers, footers, labels) or sample over a short
 * window instead of a single instant.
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

/** Mount one example, render fully, and return the decoded screen grid. */
async function renderExample(element: ReactElement): Promise<string> {
  const setup: TestRendererSetup = await createTestRenderer({
    width: W,
    height: H,
  });
  const { renderer, cleanup, stdout } = setup;
  const root = createRoot(renderer);
  try {
    root.render(element);
    await new Promise((resolve) => setTimeout(resolve, 400));
    renderer.renderFull();
    return toGrid(stdout.getOutput(), W, H).join("\n");
  } finally {
    root.unmount();
    await new Promise((resolve) => setTimeout(resolve, 100));
    cleanup();
  }
}

/** Collect `samples` grids spaced `intervalMs` apart and join them. */
async function renderOverTime(
  element: ReactElement,
  samples = 5,
  intervalMs = 120,
): Promise<string> {
  const setup: TestRendererSetup = await createTestRenderer({
    width: W,
    height: H,
  });
  const { renderer, cleanup, stdout } = setup;
  const root = createRoot(renderer);
  try {
    root.render(element);
    await new Promise((resolve) => setTimeout(resolve, 300));
    const frames: string[] = [];
    for (let i = 0; i < samples; i++) {
      renderer.renderFull();
      frames.push(toGrid(stdout.getOutput(), W, H).join("\n"));
      stdout.clear();
      await new Promise((resolve) => setTimeout(resolve, intervalMs));
    }
    return frames.join("\n");
  } finally {
    root.unmount();
    await new Promise((resolve) => setTimeout(resolve, 100));
    cleanup();
  }
}

// ── component examples ───────────────────────────────────────────────────────

describe("component examples render", () => {
  it("Box shows layouts", async () => {
    const grid = await renderExample(<BoxExample />);
    expect(grid).toContain("Box");
  });

  it("Text shows styled content", async () => {
    const grid = await renderExample(<TextExample />);
    expect(grid).toContain("Text");
  });

  it("Input shows text field", async () => {
    const grid = await renderExample(<InputExample />);
    expect(grid).toContain("Input");
  });

  it("Select shows list picker", async () => {
    const grid = await renderExample(<SelectExample />);
    expect(grid).toContain("Select");
  });

  it("Slider shows range input", async () => {
    const grid = await renderExample(<SliderExample />);
    expect(grid).toContain("Slider");
  });

  it("TabSelect shows tab navigation", async () => {
    const grid = await renderExample(<TabSelectExample />);
    expect(grid).toContain("TabSelect");
  });

  it("ScrollBox shows scrollable list", async () => {
    const grid = await renderExample(<ScrollBoxExample />);
    expect(grid).toContain("ScrollBox");
  });

  it("Canvas shows app shell", async () => {
    const grid = await renderExample(<CanvasExample />);
    expect(grid).toContain("Dashboard");
    expect(grid).toContain("Projects");
  });

  it("Textarea shows multi-line editor", async () => {
    const grid = await renderExample(<TextareaExample />);
    expect(grid).toContain("Textarea");
  });

  it("TextNode shows rich inline markup", async () => {
    const grid = await renderExample(<TextNodeExample />);
    expect(grid).toContain("TextNode");
  });
});

// ── layout & composition examples ────────────────────────────────────────────

describe("layout & composition examples render", () => {
  it("InputSelectLayout shows selects and input", async () => {
    const grid = await renderExample(<InputSelectLayoutExample />);
    expect(grid).toContain(" INPUT & SELECT LAYOUT");
    expect(grid).toContain("focus:");
    expect(grid).toContain(" Color ");
    expect(grid).toContain(" Size ");
  });

  it("LayoutSystem cycles demos", async () => {
    const grid = await renderOverTime(<LayoutSystemExample />);
    expect(grid).toContain("Horizontal Layout");
    expect(grid).toContain("SPACE: next");
  });

  it("NestedZIndex shows groups", async () => {
    const grid = await renderOverTime(<NestedZIndexExample />);
    expect(grid).toContain("Nested Render Objects & Z-Index Demo");
    expect(grid).toMatch(/Group A {2}\(z=\d+\)/);
  });

  it("Multitab shows tab groups", async () => {
    const grid = await renderExample(<MultitabExample />);
    expect(grid).toContain("Multi-Tab Demo");
    expect(grid).toContain("Component Showcase");
  });

  it("RelativePositioning shows stage chrome", async () => {
    const grid = await renderOverTime(<RelativePositioningExample />);
    expect(grid).toContain("Relative Positioning Demo");
    expect(grid).toContain("Static Parent (doesn't move)");
    expect(grid).toMatch(/Parent B Position: \(\d+, \d+\)/);
  });

  it("SplitFooterImage shows image demo", async () => {
    const grid = await renderExample(<SplitFooterImageExample />);
    expect(grid).toContain("Split Footer");
  });

  it("SplitFooterPlasmaImage shows plasma demo", async () => {
    const grid = await renderOverTime(<SplitFooterPlasmaImageExample />);
    expect(grid).toContain("MODE");
    expect(grid).toContain("KEYS");
  });

  it("SplitFooterStreaming shows streaming demo", async () => {
    const grid = await renderOverTime(<SplitFooterStreamingExample />);
    expect(grid).toContain("MODE");
    expect(grid).toContain("SCENE");
  });
});
