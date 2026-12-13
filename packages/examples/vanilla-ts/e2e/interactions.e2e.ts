import { describe, it } from "vitest";
import { bunProgram } from "./exampleCatalog";
import { withBootedApp } from "./helpers";

/**
 * Interaction suite: drive the interactive examples with real key events and
 * assert the visible screen updates — typing, focus movement, selection
 * changes, slider values, tab switching, and ScrollBox row insertion.
 */
describe("vanilla examples — interactions", () => {
  it("input: typing updates the focused field and Tab moves focus", async () => {
    await withBootedApp(
      bunProgram("src/component-examples/input.example.ts"),
      "Name",
      async (terminal) => {
        await terminal.type("Ada Lovelace");
        await terminal.getByText("Ada Lovelace").expect();
        await terminal.press("Tab");
        await terminal.type("ada@example.com");
        await terminal.getByText("ada@example.com").expect();
      },
    );
  });

  it("select: ArrowDown moves the selection and updates the detail pane", async () => {
    await withBootedApp(
      bunProgram("src/component-examples/select.example.ts"),
      "value: new",
      async (terminal) => {
        await terminal.press("Down");
        await terminal.getByText("value: open").expect();
        await terminal.press("Down");
        await terminal.getByText("value: clone").expect();
      },
    );
  });

  it("slider: ArrowRight bumps the focused Volume slider value", async () => {
    await withBootedApp(
      bunProgram("src/component-examples/slider.example.ts"),
      "Volume",
      async (terminal) => {
        await terminal.getByText("60").expect();
        await terminal.press("Right");
        await terminal.getByText("61").expect();
      },
    );
  });

  it("tabSelect: ArrowRight switches to the Files tab content", async () => {
    await withBootedApp(
      bunProgram("src/component-examples/tabSelect.example.ts"),
      "Project: BetterTUI",
      async (terminal) => {
        await terminal.press("Right");
        await terminal.getByText("index.ts").expect();
      },
    );
  });

  it("scrollBox: pressing 'a' inserts a new row visible after scrolling to the bottom", async () => {
    await withBootedApp(
      bunProgram("src/component-examples/scrollBox.example.ts"),
      "Status",
      async (terminal) => {
        await terminal.press("a");
        await terminal.press("End");
        await terminal.press("PageDown");
        await terminal.getByText("Item 51").expect();
      },
    );
  });
});
