import type { TestRendererSetup } from "@bettertui/core";
import { Box, createTestRenderer, parseAnsiGrid, stripAnsi, Text } from "@bettertui/core";
import { afterEach, describe, expect, it } from "vitest";

describe("absolute-positioned button: Box with Text child", () => {
  const W = 80;
  const H = 24;
  let setup: TestRendererSetup | undefined;

  afterEach(() => {
    setup?.cleanup();
    setup = undefined;
  });

  function mountButton(s: TestRendererSetup): void {
    const box = new Box(s.renderer, {
      id: "btn",
      zIndex: 150,
      width: 16,
      height: 3,
      backgroundColor: "#F85149",
      borderStyle: "single",
      borderColor: "#FFFFFF",
      position: "absolute",
      bottom: 1,
      right: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      border: true,
    });
    const text = new Text(s.renderer, {
      id: "btn-text",
      content: "BOTTOM RIGHT",
      fg: "#FFFFFF",
      bg: "transparent",
      flexGrow: 1,
      flexShrink: 1,
      textAlign: "center",
    });
    box.add(text);
    s.renderer.root.add(box);
  }

  it("mounts without errors", async () => {
    setup = await createTestRenderer({ width: W, height: H });
    expect(() => {
      if (setup) mountButton(setup);
    }).not.toThrow();
  });

  it("produces a non-empty frame", async () => {
    setup = await createTestRenderer({ width: W, height: H });
    mountButton(setup);
    await expect
      .poll(
        () => {
          setup?.renderOnce();
          return setup?.captureFrame().length ?? 0;
        },
        { timeout: 2_000, interval: 10 },
      )
      .toBeGreaterThan(50);
  });

  it("renders 'BOTTOM RIGHT' text in the frame", async () => {
    setup = await createTestRenderer({ width: W, height: H });
    setup.renderer.setBackgroundColor("#0D1117");
    mountButton(setup);

    await expect
      .poll(
        () => {
          setup?.renderOnce();
          return stripAnsi(setup?.captureFrame() ?? "");
        },
        { timeout: 2_000, interval: 10 },
      )
      .toContain("BOTTOM RIGHT");
  });

  it("text cells have red background and white foreground", async () => {
    setup = await createTestRenderer({ width: W, height: H });
    setup.renderer.setBackgroundColor("#0D1117");
    mountButton(setup);

    await expect
      .poll(
        () => {
          setup?.renderOnce();
          return stripAnsi(setup?.captureFrame() ?? "");
        },
        { timeout: 2_000, interval: 10 },
      )
      .toContain("BOTTOM RIGHT");

    const grid = parseAnsiGrid(setup.captureFrame(), W, H);
    const innerRow = 21;
    const textCells = grid[innerRow]?.filter((c) => "BOTTOMRIGH".includes(c.ch) && c.ch !== " ");
    expect(textCells?.length).toBeGreaterThan(0);

    const redBg = textCells?.every((c) => c.bg.includes("248"));
    expect(redBg).toBe(true);

    const whiteFg = textCells?.every((c) => c.fg.includes("255"));
    expect(whiteFg).toBe(true);
  });
});
