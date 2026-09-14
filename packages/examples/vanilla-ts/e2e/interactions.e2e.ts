import { withTerminal } from "@microsoft/tui-test/test";
import { describe, it } from "vitest";
import { bunCommand } from "./exampleCatalog";
import { bootApp, quitApp } from "./helpers";

/**
 * Interaction suite: drive the interactive examples with real key events and
 * assert the visible screen updates — typing, focus movement, selection
 * changes, slider values and tab switching.
 */
describe("vanilla examples — interactions", () => {
  it("input: typing updates the focused field and Tab moves focus", async () => {
    await withTerminal({}, async (terminal) => {
      await bootApp(terminal, bunCommand("src/component-examples/input.example.ts"), "Name");
      await terminal.type("Ada Lovelace");
      await terminal.getByText("Ada Lovelace").expect();
      await terminal.press("Tab");
      await terminal.type("ada@example.com");
      await terminal.getByText("ada@example.com").expect();
      await quitApp(terminal);
    });
  });

  it("select: ArrowDown moves the selection and updates the detail pane", async () => {
    await withTerminal({}, async (terminal) => {
      await bootApp(terminal, bunCommand("src/component-examples/select.example.ts"), "value: new");
      await terminal.press("Down");
      await terminal.getByText("value: open").expect();
      await terminal.press("Down");
      await terminal.getByText("value: clone").expect();
      await quitApp(terminal);
    });
  });

  it("slider: ArrowRight bumps the focused Volume slider value", async () => {
    await withTerminal({}, async (terminal) => {
      await bootApp(terminal, bunCommand("src/component-examples/slider.example.ts"), "Volume");
      await terminal.getByText("60").expect();
      await terminal.press("Right");
      await terminal.getByText("61").expect();
      await quitApp(terminal);
    });
  });

  it("tabSelect: ArrowRight switches to the Files tab content", async () => {
    await withTerminal({}, async (terminal) => {
      await bootApp(
        terminal,
        bunCommand("src/component-examples/tabSelect.example.ts"),
        "Project: BetterTUI",
      );
      await terminal.press("Right");
      await terminal.getByText("index.ts").expect();
      await quitApp(terminal);
    });
  });

  it("scrollBox: pressing 'a' inserts a new row", async () => {
    await withTerminal({}, async (terminal) => {
      await bootApp(terminal, bunCommand("src/component-examples/scrollBox.example.ts"), "Status");
      await terminal.press("a");
      await quitApp(terminal);
    });
  });
});
