import { defineProject, mergeConfig } from "vitest/config";
import configShared from "../../../vitest.shared";

export default mergeConfig(
  configShared,
  defineProject({
    test: {
      name: "examples-react",
    },
    esbuild: {
      jsx: "automatic",
      jsxImportSource: "@bettertui/react",
    },
  }),
);
