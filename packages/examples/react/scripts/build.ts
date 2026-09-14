#!/usr/bin/env node

import { execSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import process from "node:process";

const rootDir = resolve(import.meta.dirname, "../../../..");
const examplesDir = resolve(import.meta.dirname, "..");
const distDir = resolve(examplesDir, "dist");

console.log("Building @bettertui/examples-react...");

// Step 1: Ensure @bettertui/core and @bettertui/react are built and available via workspace dependencies
try {
  console.log("  [1/3] Building @bettertui/core...");
  execSync("pnpm --filter @bettertui/core build", {
    cwd: rootDir,
    stdio: "inherit",
    env: {
      ...process.env,
      PATH: `${process.env.HOME}/.cargo/bin:${process.env.PATH}`,
    },
  });
} catch (error) {
  console.error("Error: Failed to build @bettertui/core dependency.", error);
  process.exit(1);
}

try {
  console.log("  [2/3] Building @bettertui/react...");
  execSync("pnpm --filter @bettertui/react build", {
    cwd: rootDir,
    stdio: "inherit",
  });
} catch (error) {
  console.error("Error: Failed to build @bettertui/react dependency.", error);
  process.exit(1);
}

// Step 2: Ensure output dist directory exists
if (!existsSync(distDir)) {
  mkdirSync(distDir, { recursive: true });
}

// Step 3: Bundle examples
try {
  console.log("  [3/3] Transpiling @bettertui/examples-react...");
  execSync("pnpm exec tsdown --entry src/index.tsx --format esm --out-dir dist --clean", {
    cwd: examplesDir,
    stdio: "inherit",
  });
  console.log("✅ Successfully built @bettertui/examples-react\n");
} catch (error) {
  console.error("Error: Failed to bundle @bettertui/examples-react.", error);
  process.exit(1);
}
