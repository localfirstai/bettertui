#!/usr/bin/env tsx

/**
 * Generic example runner for e2e tests. Boots an example module under tsx/node
 * (no Bun) the same way the `import.meta.main` guard would: create the
 * renderer, run the example, install the shared demo keys, start rendering.
 *
 * Usage: tsx scripts/e2e-run.ts src/component-examples/box.example.ts
 */

import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { type CliRenderer, createCliRenderer } from "@bettertui/core";
import { setupCommonDemoKeys } from "../src/lib/standaloneKeys";

const modulePath = process.argv[2];

if (!modulePath) {
  console.error("usage: tsx scripts/e2e-run.ts <example-module-path>");
  process.exit(2);
}

interface ExampleModule {
  run: (renderer: CliRenderer) => void;
  destroy?: (renderer: CliRenderer) => void;
}

const example = (await import(pathToFileURL(resolve(modulePath)).href)) as ExampleModule;

if (typeof example.run !== "function") {
  console.error(`module ${modulePath} does not export run()`);
  process.exit(2);
}

const renderer = await createCliRenderer({ exitOnCtrlC: true });
example.run(renderer);
setupCommonDemoKeys(renderer);
renderer.start();
