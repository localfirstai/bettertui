import { defineProject, mergeConfig } from "vitest/config";
import configShared from "../../../vitest.shared.ts";

export default mergeConfig(
  configShared,
  defineProject({
    test: {
      name: "examples-react",
    },
    oxc: {
      jsx: {
        runtime: "automatic",
        importSource: "@bettertui/react",
      },
    },
  }),
);
