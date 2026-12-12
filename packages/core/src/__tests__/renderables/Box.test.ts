import { afterEach, describe, expect, it, vi } from "vitest";
import { CliRenderer } from "../../platform/cliRenderer";
import { Box } from "../../renderables/Box";
import { createTestStdin, createTestStdout } from "../../testing/testStreams";

function muteStdout() {
  return vi.spyOn(process.stdout, "write").mockImplementation(() => true);
}

function setup(width = 80, height = 24) {
  const spy = muteStdout();
  const stdin = createTestStdin();
  const stdout = createTestStdout(width, height);
  const origStdin = process.stdin;
  const origStdout = process.stdout;
  Object.defineProperty(process, "stdin", {
    value: stdin,
    writable: true,
    configurable: true,
  });
  Object.defineProperty(process, "stdout", {
    value: stdout,
    writable: true,
    configurable: true,
  });

  const renderer = new CliRenderer({ width, height, autoStart: false });
  renderer.start();

  const cleanup = () => {
    renderer.stop();
    renderer.destroy();
    spy.mockRestore();
    Object.defineProperty(process, "stdin", {
      value: origStdin,
      writable: true,
      configurable: true,
    });
    Object.defineProperty(process, "stdout", {
      value: origStdout,
      writable: true,
      configurable: true,
    });
  };

  return { renderer, cleanup };
}

describe("Box border title", () => {
  let cleanup: (() => void) | undefined;
  afterEach(() => {
    cleanup?.();
    cleanup = undefined;
  });

  it("sends the title as node text with center alignment", () => {
    const s = setup();
    cleanup = s.cleanup;
    const setText = vi.spyOn(s.renderer, "setText");
    const setNodeStyle = vi.spyOn(s.renderer, "setNodeStyle");

    const box = new Box(s.renderer, {
      border: true,
      borderStyle: "single",
      title: " Panel Title ",
      titleAlignment: "center",
    });

    expect(setText).toHaveBeenCalledWith(box.nodeId, " Panel Title ");
    const styleArg = setNodeStyle.mock.calls.at(-1)?.[1] as Record<string, unknown>;
    expect(styleArg.border).toBe("single");
    expect(styleArg.text_align).toBe("center");
  });

  it("does not send text for a bordered box without a title", () => {
    const s = setup();
    cleanup = s.cleanup;
    const setText = vi.spyOn(s.renderer, "setText");
    const setNodeStyle = vi.spyOn(s.renderer, "setNodeStyle");

    new Box(s.renderer, { border: true, borderStyle: "single" });

    expect(setText).not.toHaveBeenCalled();
    const styleArg = setNodeStyle.mock.calls.at(-1)?.[1] as Record<string, unknown>;
    expect(styleArg.text_align).toBe("left");
  });

  it("does not send the title when borderStyle is none", () => {
    const s = setup();
    cleanup = s.cleanup;
    const setText = vi.spyOn(s.renderer, "setText");
    const setNodeStyle = vi.spyOn(s.renderer, "setNodeStyle");

    new Box(s.renderer, {
      border: true,
      borderStyle: "none",
      title: "LEAKCHECK",
      titleAlignment: "center",
    });

    expect(setText).not.toHaveBeenCalled();
    const styleArg = setNodeStyle.mock.calls.at(-1)?.[1] as Record<string, unknown>;
    expect(styleArg.border).toBe("none");
    expect(styleArg.text_align).toBe("left");
  });

  it("sends the title when set after creation and clears it when unset", () => {
    const s = setup();
    cleanup = s.cleanup;
    const setText = vi.spyOn(s.renderer, "setText");

    const box = new Box(s.renderer, { border: true, borderStyle: "single" });
    expect(setText).not.toHaveBeenCalledWith(box.nodeId, expect.anything());

    box.title = "Hello";
    expect(setText).toHaveBeenCalledWith(box.nodeId, "Hello");

    setText.mockClear();
    box.title = undefined;
    expect(setText).toHaveBeenCalledWith(box.nodeId, "");
  });

  it("clears a sent title when the border style becomes none", () => {
    const s = setup();
    cleanup = s.cleanup;
    const setText = vi.spyOn(s.renderer, "setText");
    const setNodeStyle = vi.spyOn(s.renderer, "setNodeStyle");

    const box = new Box(s.renderer, {
      border: true,
      borderStyle: "single",
      title: "Panel Title",
      titleAlignment: "center",
    });
    expect(setText).toHaveBeenCalledWith(box.nodeId, "Panel Title");

    setText.mockClear();
    box.borderStyle = "none";

    expect(setText).toHaveBeenCalledWith(box.nodeId, "");
    const styleArg = setNodeStyle.mock.calls.at(-1)?.[1] as Record<string, unknown>;
    expect(styleArg.text_align).toBe("left");
  });

  it("does not send the title when there is no border", () => {
    const s = setup();
    cleanup = s.cleanup;
    const setText = vi.spyOn(s.renderer, "setText");

    new Box(s.renderer, { title: "Panel Title", titleAlignment: "center" });

    expect(setText).not.toHaveBeenCalled();
  });
});
