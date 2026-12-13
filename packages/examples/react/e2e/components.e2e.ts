import { describe, it } from "vitest";
import { REACT_EXAMPLES } from "./exampleCatalog";
import { runExampleByIndex, withBootedLauncher } from "./helpers";

/**
 * Component suite: every registered example runs from the launcher (navigate
 * with Down/Enter), renders its headline marker and quits cleanly from inside
 * the example with Ctrl+C (exit 0).
 */
describe("react launcher — component smoke", () => {
  for (const example of REACT_EXAMPLES) {
    it(`runs from launcher: ${example.id}`, async () => {
      await withBootedLauncher(async (terminal) => {
        await runExampleByIndex(terminal, example.index);
        await terminal.getByText(example.marker).expect({ timeout: 20_000 });
      });
    });
  }
});
