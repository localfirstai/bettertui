import { defineConfig } from "vitest/config";

const isCI = process.env.CI === "true" || process.env.GITHUB_ACTIONS === "true";
const emitBlob = process.env.VITEST_BLOB_REPORT === "1";

/**
 * Resolve Vitest reporters for standalone per-package runs. Enables GitHub
 * Actions Job Summary annotations and JUnit output in CI, and optional blob
 * reports for Turborepo-cached coverage aggregation.
 */
function buildReporters(): Array<string | [string, Record<string, unknown>]> {
  const reporters: Array<string | [string, Record<string, unknown>]> = ["default"];
  if (isCI) {
    reporters.push("github-actions");
    reporters.push(["junit", { outputFile: "coverage/junit.xml" }]);
  }
  if (emitBlob) {
    reporters.push(["blob", { outputFile: "coverage/blob/report.json" }]);
  }
  return reporters;
}

export const sharedProjectTestConfig = {
  environment: "node" as const,
  pool: "forks" as const,
  include: ["src/**/*.test.{ts,tsx}"],
  globals: false,
  snapshotFormat: {
    indent: 2,
    escapeString: true,
  },
  typecheck: {
    enabled: false,
    include: ["src/**/*.test-d.{ts,tsx}"],
  },
  tags: [
    { name: "unit" },
    { name: "integration" },
    { name: "native" },
    { name: "slow", timeout: 30_000 },
  ],
};

export const sharedCoverageConfig = {
  provider: "v8" as const,
  reporter: ["text", "json", "html", "lcov", "clover"],
  include: ["src/**"],
  exclude: [
    "src/**/*.test.ts",
    "src/**/*.test.tsx",
    "src/**/*.test-d.ts",
    "src/**/*.test-d.tsx",
    "src/**/*.bench.ts",
    "src/**/*.d.ts",
    "src/**/__tests__/**",
    "src/**/__test__/**",
  ],
};

export default defineConfig({
  test: {
    ...sharedProjectTestConfig,
    reporters: buildReporters(),
    coverage: sharedCoverageConfig,
  },
});
