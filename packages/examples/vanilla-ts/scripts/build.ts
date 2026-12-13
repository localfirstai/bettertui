#!/usr/bin/env node

import { execSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import process from "node:process";

const rootDir = resolve(import.meta.dirname, "../../../..");
const examplesDir = resolve(import.meta.dirname, "..");
const distDir = resolve(examplesDir, "dist");
const coreDistEntry = resolve(rootDir, "packages/core/dist/index.mjs");

console.log("Building @bettertui/examples...");

if (!existsSync(coreDistEntry)) {
  console.error(
    "Error: @bettertui/core is not built yet. Run `pnpm build` from the repository root first.",
  );
  process.exit(1);
}

if (!existsSync(distDir)) {
  mkdirSync(distDir, { recursive: true });
}

try {
  execSync("pnpm exec tsdown --entry src/index.ts --format esm --out-dir dist --clean", {
    cwd: examplesDir,
    stdio: "inherit",
  });
  console.log("Successfully built @bettertui/examples\n");
} catch (error) {
  console.error("Error: Failed to bundle @bettertui/examples.", error);
  process.exit(1);
}
