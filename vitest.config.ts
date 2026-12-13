import { defineConfig } from "vitest/config";
import { sharedCoverageConfig, sharedProjectTestConfig } from "./vitest.shared.ts";

/**
 * Root Vitest configuration using `test.projects` for unified local test
 * execution, watch mode, and merged coverage across the monorepo. CI continues
 * to invoke per-package `turbo run test` so Turborepo caches each package
 * independently.
 */
export default defineConfig({
  test: {
    coverage: sharedCoverageConfig,
    projects: [
      {
        test: {
          ...sharedProjectTestConfig,
          name: "shared",
          root: "./packages/shared",
        },
      },
      {
        test: {
          ...sharedProjectTestConfig,
          name: "core",
          root: "./packages/core",
        },
      },
      {
        test: {
          ...sharedProjectTestConfig,
          name: "react",
          root: "./packages/react",
        },
      },
      {
        test: {
          ...sharedProjectTestConfig,
          name: "solid",
          root: "./packages/solid",
        },
      },
      {
        test: {
          ...sharedProjectTestConfig,
          name: "testing",
          root: "./packages/testing",
        },
      },
      {
        test: {
          ...sharedProjectTestConfig,
          name: "examples",
          root: "./packages/examples/vanilla-ts",
        },
      },
      {
        oxc: {
          jsx: {
            runtime: "automatic",
            importSource: "@bettertui/react",
          },
        },
        test: {
          ...sharedProjectTestConfig,
          name: "examples-react",
          root: "./packages/examples/react",
        },
      },
      {
        test: {
          ...sharedProjectTestConfig,
          name: "scripts",
          root: ".",
          include: ["scripts/**/*.test.ts"],
        },
      },
    ],
  },
});
