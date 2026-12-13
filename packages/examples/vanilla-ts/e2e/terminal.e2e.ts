import { describe, it } from "vitest";
import { bunProgram, launcherProgram } from "./exampleCatalog";
import { withBootedApp } from "./helpers";

/**
 * Terminal-capability suite: asserts OSC window-title behaviour (the launcher
 * title and the cycling title demo) and SIGWINCH-driven relayout via real
 * terminal resizes — emulator capabilities that only a PTY-driven harness
 * can verify.
 */
describe("vanilla examples — terminal capabilities", () => {
  it("terminalTitle: sets the boot title and cycles through scheduled titles", async () => {
    await withBootedApp(
      bunProgram("src/examples/terminalTitle.example.ts"),
      "Current terminal title:",
      async (terminal) => {
        await terminal.expectTitle("BetterTUI Test");
        await terminal.waitTitle("Success!", { timeout: 20_000 });
        await terminal.getByText("Current terminal title: Success!").expect();
      },
    );
  });

  it("launcher: sets the BetterTUI Examples window title on boot", async () => {
    await withBootedApp(launcherProgram(), "Filter examples...", async (terminal) => {
      await terminal.expectTitle("BetterTUI Examples");
    });
  });

  it("layoutSystem: survives grow and shrink resizes without losing content", async () => {
    await withBootedApp(
      bunProgram("src/examples/layoutSystem.example.ts"),
      "SIDEBAR",
      async (terminal) => {
        await terminal.resize(120, 40);
        await terminal.getByText("SIDEBAR").expect({ timeout: 10_000 });
        await terminal.resize(70, 20);
        await terminal.getByText("SIDEBAR").expect({ timeout: 10_000 });
        await terminal.resize(100, 30);
        await terminal.getByText("SIDEBAR").expect({ timeout: 10_000 });
      },
    );
  });
});
