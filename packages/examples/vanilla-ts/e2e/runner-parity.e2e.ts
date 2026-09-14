import { withTerminal } from "@microsoft/tui-test/test";
import { describe, it } from "vitest";
import { runnerCommand, VANILLA_EXAMPLES } from "./exampleCatalog";
import { bootExpectAndQuit } from "./helpers";

/**
 * Runtime parity: the same examples that boot under Bun through their
 * `import.meta.main` guards must also boot under plain tsx/node via the
 * generic runner (`scripts/e2e-run.ts`) — the Bun-free path used by CI and
 * by anyone developing without Bun installed.
 *
 * Covers one representative example per style: a plain component, a layout
 * demo, an animated demo and a split-footer demo.
 */
const PARITY_EXAMPLE_IDS = ["box", "slider", "multitab", "splitFooterImage"] as const;

const parityExamples = PARITY_EXAMPLE_IDS.map((id) =>
  VANILLA_EXAMPLES.find((example) => example.id === id),
).filter((example) => example !== undefined);

describe("vanilla examples — tsx runner parity", () => {
  for (const example of parityExamples) {
    it(`boots via tsx runner: ${example.id}`, async () => {
      await withTerminal({}, async (terminal) => {
        await bootExpectAndQuit(terminal, runnerCommand(example.modulePath), example.marker);
      });
    });
  }
});
