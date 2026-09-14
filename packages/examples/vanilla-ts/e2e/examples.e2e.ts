import { withTerminal } from "@microsoft/tui-test/test";
import { describe, it } from "vitest";
import { bunCommand, VANILLA_EXAMPLES } from "./exampleCatalog";
import { bootExpectAndQuit } from "./helpers";

/**
 * Smoke suite: every active example boots standalone under Bun (through its
 * `import.meta.main` guard), renders its headline marker, and exits cleanly
 * with code 0 on Ctrl+C.
 */
describe("vanilla examples — boot smoke (bun)", () => {
  for (const example of VANILLA_EXAMPLES) {
    it(`boots and quits cleanly: ${example.id}`, async () => {
      await withTerminal({}, async (terminal) => {
        await bootExpectAndQuit(terminal, bunCommand(example.modulePath), example.marker);
      });
    });
  }
});
