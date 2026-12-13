import { defineConfig } from "vitest/config";

const isCI = process.env.CI === "true" || process.env.GITHUB_ACTIONS === "true";

/**
 * E2E config for the React launcher TUI suites under `e2e/`. Separate from the
 * unit config: these tests drive real PTYs via `@microsoft/tui-test` using
 * isolated ephemeral sessions across bounded fork workers.
 */
export default defineConfig({
  test: {
    name: "examples-react-e2e",
    environment: "node",
    include: ["e2e/**/*.e2e.ts"],
    globalSetup: ["e2e/pruneArtifacts.ts"],
    testTimeout: 120_000,
    hookTimeout: 60_000,
    retry: isCI ? 1 : 0,
    pool: "forks",
    fileParallelism: true,
    maxWorkers: 2,
    sequence: { concurrent: false },
    reporters: isCI
      ? ["default", "github-actions", ["junit", { outputFile: "logs/e2e/junit.xml" }]]
      : ["default"],
  },
});
