import { defineConfig } from "vitest/config";

/**
 * E2E config for the React launcher TUI suites under `e2e/`. Deliberately
 * separate from the unit config: these tests drive real PTYs, boot the
 * launcher per test and take minutes, so they never run as part of
 * `vitest run` (unit) and are always executed serially.
 */
export default defineConfig({
  test: {
    name: "examples-react-e2e",
    environment: "node",
    include: ["e2e/**/*.e2e.ts"],
    globalSetup: ["e2e/pruneArtifacts.ts"],
    testTimeout: 120_000,
    hookTimeout: 60_000,
    fileParallelism: false,
    pool: "forks",
    sequence: { concurrent: false },
  },
});
