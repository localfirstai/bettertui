import { describe, expect, it } from "vitest";
import { customMatchers } from "../matchers/index";
import { TestTerminal } from "../terminal/test-terminal";

describe("customMatchers and TestTerminal.write", () => {
  it("decodes cursor-positioned truecolor ANSI into the terminal matrix", () => {
    const terminal = new TestTerminal({ width: 20, height: 4 });
    terminal.write("\x1b[2;3H\x1b[38;2;255;128;0mHi\x1b[0m");

    const cell = terminal.getCell(2, 1);
    expect(cell?.char).toBe("H");
    expect(cell?.fg).toBe("rgb(255,128,0)");
    expect(terminal.renderText()).toContain("Hi");
  });

  it("evaluates toHaveCell and toBeFocused matchers", () => {
    const terminal = new TestTerminal({ width: 10, height: 2 });
    terminal.matrix.writeString(0, 0, "OK", { bold: true });
    terminal.setFocusedNodeId("btn-1");

    expect(customMatchers.toHaveCell(terminal, { x: 0, y: 0, char: "O", bold: true }).pass).toBe(
      true,
    );
    expect(customMatchers.toHaveCell(terminal, { x: 0, y: 0, char: "X" }).pass).toBe(false);
    expect(customMatchers.toBeFocused(terminal).pass).toBe(true);

    terminal.setFocusedNodeId(null);
    expect(customMatchers.toBeFocused(terminal).pass).toBe(false);
  });
});
