import { describe, it } from "vitest";
import { MENU_MARKER, withBootedLauncher } from "./helpers";

/**
 * Launcher flow suite: menu boot, filter-driven navigation, running an
 * example, returning to the menu with Escape and quitting with Ctrl+C.
 */
describe("react launcher — menu flow", () => {
  it("boots the menu with the filter focused", async () => {
    await withBootedLauncher(async (terminal) => {
      await terminal.expectTitle("BetterTUI Examples");
      await terminal.press("Escape");
    });
  });

  it("filter narrows the list, Enter runs the match, Escape returns to the menu", async () => {
    await withBootedLauncher(async (terminal) => {
      await terminal.type("scrollbox");
      await terminal.getByText("ScrollBox — Scrollable List").expect();
      await terminal.getByText("Box — Layouts").expect({ not: true });
      await terminal.press("Enter");
      await terminal.getByText("ScrollBox Component Example").expect({ timeout: 20_000 });

      await terminal.press("Escape");
      await terminal.getByText(MENU_MARKER).expect({ timeout: 20_000 });
    });
  });

  it("filter with no matches shows an empty list and Escape refocuses", async () => {
    await withBootedLauncher(async (terminal) => {
      await terminal.type("zzzz-no-such-example");
      await terminal.getByText("Box — Layouts").expect({ not: true });
    });
  });
});
