import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  statSync,
  writeFileSync,
} from "node:fs";
import * as os from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { FrameworkId, FrameworkMeta, RunManifest } from "./bench.types";
import { BENCH_APPS, TERMINAL_HEIGHT, TERMINAL_WIDTH } from "./definitions";

const APP_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const RESULTS_DIR = join(APP_ROOT, "results");
const RUN_TIMEOUT_MS = 240000;

/** On-disk size of a directory tree in KiB (all files, native assets included). */
function dirSizeKb(path: string): number {
  let total = 0;
  const stack = [path];
  while (stack.length > 0) {
    const current = stack.pop() as string;
    const stat = statSync(current);
    if (stat.isDirectory()) {
      for (const entry of readdirSync(current)) stack.push(join(current, entry));
    } else {
      total += stat.size;
    }
  }
  return Math.round(total / 1024);
}

function resolvePkgDir(pkg: string): string | null {
  try {
    // The app's own node_modules — the exact published packages the benchmark
    // imports. realpath resolves the pnpm store symlink (never the workspace).
    return realpathSync(join(APP_ROOT, "node_modules", pkg));
  } catch {
    return null;
  }
}

function pkgVersion(dir: string): string {
  return String(JSON.parse(readFileSync(join(dir, "package.json"), "utf8")).version ?? "unknown");
}

function platformPkgName(base: string): string {
  return `${base}-${process.platform}-${process.arch}`;
}

/**
 * Bundle footprint per framework: the main package plus the native/platform
 * packages it loads on this machine, resolved from the pnpm store. Shared
 * transitive deps (yoga, picocolors, …) are excluded — the frameworks' own
 * shipped code is what gets compared.
 */
function frameworkMeta(framework: FrameworkId): FrameworkMeta {
  const mainPkg = framework === "opentui" ? "@opentui/core" : "@bettertui/core";
  const mainDir = resolvePkgDir(mainPkg);
  if (!mainDir) {
    return {
      framework,
      package: mainPkg,
      version: "unknown",
      bundleKb: 0,
      bundlePackages: [],
      runtime: "bun",
    };
  }

  // pnpm layout: node_modules/.pnpm/<pkg>@<ver>/node_modules/<pkg>/.. holds
  // that package's own deps (@bettertui/shared, native platform packages).
  const siblingDir = dirname(mainDir);
  const extraPkgs =
    framework === "opentui" ? [] : ["@bettertui/shared", platformPkgName("@bettertui/core")];

  const measured: string[] = [];
  const bundlePackages: string[] = [];
  let bundleKb = 0;
  for (const pkg of [mainPkg, ...extraPkgs]) {
    const dir = pkg === mainPkg ? mainDir : join(siblingDir, pkg.split("/")[1] ?? "");
    if (!existsSync(dir)) continue;
    if (measured.some((seen) => dir === seen || dir.startsWith(`${seen}/`))) continue;
    measured.push(dir);
    bundleKb += dirSizeKb(dir);
    bundlePackages.push(`${pkg}@${pkgVersion(dir)}`);
  }

  return {
    framework,
    package: mainPkg,
    version: pkgVersion(mainDir),
    bundleKb,
    bundlePackages,
    runtime: "bun",
  };
}

function main(): void {
  const args = process.argv.slice(2);
  const onlyFlag = args.find((arg) => arg.startsWith("--framework="));
  const manifestOnly = args.includes("--manifest-only");
  const only = onlyFlag ? onlyFlag.split("=")[1] : undefined;
  if (only && only !== "opentui" && only !== "bettertui") {
    process.stderr.write(`unknown framework filter: ${only}\n`);
    process.exit(1);
  }
  const frameworks: FrameworkId[] =
    only === "opentui" || only === "bettertui" ? [only] : ["opentui", "bettertui"];

  mkdirSync(RESULTS_DIR, { recursive: true });

  const manifest: RunManifest = {
    generatedAt: new Date().toISOString(),
    runtime: "bun",
    runtimeVersion: process.versions.bun ?? "unknown",
    os: `${process.platform} ${os.release()}`,
    arch: process.arch,
    cpuModel: os.cpus()[0]?.model ?? "unknown",
    terminal: { width: TERMINAL_WIDTH, height: TERMINAL_HEIGHT },
    frameworks: frameworks.map(frameworkMeta),
  };
  writeFileSync(join(RESULTS_DIR, "manifest.json"), JSON.stringify(manifest, null, 2));
  if (manifestOnly) {
    process.stdout.write("manifest regenerated\n");
    return;
  }

  let failures = 0;
  for (const framework of frameworks) {
    for (const app of BENCH_APPS) {
      const out = join(RESULTS_DIR, "raw", framework, `${app.id}.json`);
      process.stdout.write(`[bench] ${framework}/${app.id} ... `);
      const child = spawnSync(
        process.execPath,
        [join("src", "bench", "run.ts"), framework, app.id],
        {
          cwd: APP_ROOT,
          stdio: ["ignore", "inherit", "inherit"],
          timeout: RUN_TIMEOUT_MS,
        },
      );
      if (child.status !== 0 || !existsSync(out)) {
        failures++;
        process.stdout.write(`FAILED (exit ${child.status})\n`);
      } else {
        process.stdout.write("ok\n");
      }
    }
  }

  if (failures > 0) {
    process.stdout.write(`${failures} run(s) failed — see stderr above\n`);
    process.exit(1);
  }
  process.stdout.write("all runs complete — run `pnpm compare` to build the report\n");
}

main();
