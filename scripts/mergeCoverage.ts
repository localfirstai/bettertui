import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const PACKAGES = [
  "packages/shared",
  "packages/core",
  "packages/react",
  "packages/solid",
  "packages/testing",
  "packages/examples/vanilla-ts",
  "packages/examples/react",
] as const;

/**
 * Stage per-package Vitest blob reports into a flat directory and invoke
 * `vitest --merge-reports` so Turborepo-cached package coverage runs produce a
 * single merged monorepo report under `coverage/merged/`.
 */
function main(): void {
  const rootDir = resolve(fileURLToPath(new URL("..", import.meta.url)));
  const stagingDir = join(rootDir, "coverage", "merged-blob");
  const reportDir = join(rootDir, "coverage", "merged");

  rmSync(stagingDir, { recursive: true, force: true });
  mkdirSync(stagingDir, { recursive: true });

  let count = 0;
  for (const pkg of PACKAGES) {
    const blobFile = join(rootDir, pkg, "coverage", "blob", "report.json");
    if (existsSync(blobFile)) {
      const slug = pkg.replace(/[\\/]/g, "-");
      copyFileSync(blobFile, join(stagingDir, `blob-${slug}.json`));
      count++;
    }
  }

  if (count === 0) {
    console.error(
      "No blob reports found. Run `VITEST_BLOB_REPORT=1 pnpm test:coverage` before merging.",
    );
    process.exit(1);
  }

  const require = createRequire(import.meta.url);
  const vitestDir = dirname(require.resolve("vitest/package.json"));
  const vitestCli = join(vitestDir, "vitest.mjs");
  const result = spawnSync(
    process.execPath,
    [
      vitestCli,
      "run",
      "--merge-reports",
      stagingDir,
      "--coverage.enabled",
      "--coverage.provider=v8",
      "--coverage.reporter=text",
      "--coverage.reporter=lcov",
      "--coverage.reporter=html",
      `--coverage.reportsDirectory=${reportDir}`,
    ],
    {
      cwd: rootDir,
      stdio: "inherit",
    },
  );

  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

main();
