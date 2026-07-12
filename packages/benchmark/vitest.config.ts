import { defineProject, mergeConfig } from "vitest/config";
import configShared from "../../vitest.shared";

export default mergeConfig(
  configShared,
  defineProject({
    test: {
      name: "benchmark",
      include: ["src/**/*.bench.ts"],
      bench: {
        reporters: ["default"],
      },
    },
  }),
);
