import { withTerminal } from "@microsoft/tui-test/test";
import { describe, it } from "vitest";
import { bunCommand } from "./exampleCatalog";
import { bootApp, quitApp } from "./helpers";

/**
 * Terminal-capability suite: asserts OSC window-title behaviour (the launcher
 * title and the cycling title demo) and SIGWINCH-driven relayout via real
 * terminal resizes — emulator capabilities that only a PTY-driven harness
 * can verify.
 */
describe("vanilla examples — terminal capabilities", () => {
  it("terminalTitle: sets the boot title and cycles through scheduled titles", async () => {
    await withTerminal({}, async (terminal) => {
      await bootApp(
        terminal,
        bunCommand("src/examples/terminalTitle.example.ts"),
        "Current terminal title:",
      );
      await terminal.expectTitle("BetterTUI Test");
      await terminal.waitTitle("Success!", { timeout: 20_000 });
      await terminal.getByText("Current terminal title: Success!").expect();
      await quitApp(terminal);
    });
  });

  it("launcher: sets the BetterTUI Examples window title on boot", async () => {
    await withTerminal({}, async (terminal) => {
      await bootApp(terminal, "./node_modules/.bin/tsx src/index.ts", "Filter examples...");
      await terminal.expectTitle("BetterTUI Examples");
      await quitApp(terminal);
    });
  });

  it("layoutSystem: survives grow and shrink resizes without losing content", async () => {
    await withTerminal({}, async (terminal) => {
      await bootApp(terminal, bunCommand("src/examples/layoutSystem.example.ts"), "SIDEBAR");
      await terminal.resize(120, 40);
      await terminal.getByText("SIDEBAR").expect({ timeout: 10_000 });
      await terminal.resize(70, 20);
      await terminal.getByText("SIDEBAR").expect({ timeout: 10_000 });
      await terminal.resize(100, 30);
      await terminal.getByText("SIDEBAR").expect({ timeout: 10_000 });
      await quitApp(terminal);
    });
  });
});
