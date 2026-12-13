import { describe, it } from "vitest";
import { bunProgram, VANILLA_EXAMPLES } from "./exampleCatalog";
import { bootExpectAndQuit } from "./helpers";

/**
 * Smoke suite: every active example boots standalone under Bun (through its
 * `import.meta.main` guard), renders its headline marker, and exits cleanly
 * with code 0 on Ctrl+C.
 */
describe("vanilla examples — boot smoke (bun)", () => {
  for (const example of VANILLA_EXAMPLES) {
    it(`boots and quits cleanly: ${example.id}`, async () => {
      await bootExpectAndQuit(bunProgram(example.modulePath), example.marker);
    });
  }
});
