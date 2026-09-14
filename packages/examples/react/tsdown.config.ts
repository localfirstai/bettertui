import { defineConfig } from "tsdown";

export default defineConfig({
  entry: ["src/index.tsx"],
  format: ["esm"],
  dts: false,
  clean: true,
  loader: {
    ".png": "copy",
    ".jpg": "copy",
    ".jpeg": "copy",
    ".json": "json",
  },
});
