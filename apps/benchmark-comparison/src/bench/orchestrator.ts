import { spawnSync } from "node:child_process";
import {
  copyFileSync,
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
import { aggregateRuns } from "./aggregate";
import type {
  AppMetrics,
  FailedRunResult,
  FrameworkId,
  FrameworkMeta,
  RawResult,
  RunManifest,
} from "./bench.types";
import { BENCH_APPS, TERMINAL_HEIGHT, TERMINAL_WIDTH } from "./definitions";

const APP_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const RESULTS_DIR = join(APP_ROOT, "results");
const RUN_TIMEOUT_MS = 240000;
const DEFAULT_RUNS = 3;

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

interface Options {
  frameworks: FrameworkId[];
  apps: typeof BENCH_APPS;
  runs: number;
  quick: boolean;
  manifestOnly: boolean;
}

function parseOptions(): Options {
  const args = process.argv.slice(2);
  const flag = (name: string) => {
    const arg = args.find((a) => a.startsWith(`--${name}=`));
    return arg?.slice(name.length + 3);
  };

  const onlyFramework = flag("framework");
  if (onlyFramework && onlyFramework !== "opentui" && onlyFramework !== "bettertui") {
    process.stderr.write(`unknown framework filter: ${onlyFramework}\n`);
    process.exit(1);
  }

  const appIdList =
    flag("app")
      ?.split(",")
      .map((id) => id.trim()) ?? [];
  const unknown = appIdList.filter((id) => !BENCH_APPS.some((a) => a.id === id));
  if (unknown.length > 0) {
    process.stderr.write(`unknown app id(s): ${unknown.join(", ")}\n`);
    process.exit(1);
  }

  const runs = flag("runs") ? Number.parseInt(flag("runs") as string, 10) : DEFAULT_RUNS;
  if (!Number.isInteger(runs) || runs < 1 || runs > 20) {
    process.stderr.write(`--runs must be an integer between 1 and 20\n`);
    process.exit(1);
  }

  return {
    frameworks:
      onlyFramework === "opentui" || onlyFramework === "bettertui"
        ? [onlyFramework]
        : ["opentui", "bettertui"],
    apps: appIdList.length === 0 ? BENCH_APPS : BENCH_APPS.filter((a) => appIdList.includes(a.id)),
    runs,
    quick: args.includes("--quick") || process.env.BENCH_QUICK === "1",
    manifestOnly: args.includes("--manifest-only"),
  };
}

function isFailedResult(result: RawResult): result is FailedRunResult {
  return (result as FailedRunResult).error !== undefined;
}

function main(): void {
  const options = parseOptions();

  mkdirSync(RESULTS_DIR, { recursive: true });

  const manifest: RunManifest = {
    generatedAt: new Date().toISOString(),
    runtime: "bun",
    runtimeVersion: process.versions.bun ?? "unknown",
    os: `${process.platform} ${os.release()}`,
    arch: process.arch,
    cpuModel: os.cpus()[0]?.model ?? "unknown",
    loadavg: os.loadavg().map((v) => Math.round(v * 100) / 100),
    terminal: { width: TERMINAL_WIDTH, height: TERMINAL_HEIGHT },
    runsPlanned: options.runs,
    frameworks: options.frameworks.map(frameworkMeta),
  };
  writeFileSync(join(RESULTS_DIR, "manifest.json"), JSON.stringify(manifest, null, 2));
  if (options.manifestOnly) {
    process.stdout.write("manifest regenerated\n");
    return;
  }

  const cores = os.cpus().length;
  const load = os.loadavg()[0];
  if (load > cores) {
    process.stdout.write(
      `[bench] WARNING: load average ${load.toFixed(2)} > ${cores} cores — results may be noisy\n`,
    );
  }
  if (options.quick) {
    process.stdout.write("[bench] quick mode — reduced sample counts\n");
  }

  const childEnv = options.quick ? { ...process.env, BENCH_QUICK: "1" } : process.env;
  const runsDir = join(RESULTS_DIR, "runs");
  let failures = 0;
  const startedAt = Date.now();

  for (const framework of options.frameworks) {
    for (const app of options.apps) {
      const pairStart = Date.now();
      const out = join(RESULTS_DIR, "raw", framework, `${app.id}.json`);
      const pairRunsDir = join(runsDir, framework);
      mkdirSync(pairRunsDir, { recursive: true });
      process.stdout.write(`[bench] ${framework}/${app.id} (x${options.runs}) ... `);

      const successes: AppMetrics[] = [];
      let failedRunResult: FailedRunResult | null = null;
      let spawnFailures = 0;

      for (let runIndex = 1; runIndex <= options.runs; runIndex++) {
        const child = spawnSync(
          process.execPath,
          [join("src", "bench", "run.ts"), framework, app.id],
          {
            cwd: APP_ROOT,
            stdio: ["ignore", "inherit", "inherit"],
            timeout: RUN_TIMEOUT_MS,
            env: childEnv,
          },
        );
        if (child.status !== 0 || !existsSync(out)) {
          spawnFailures++;
          process.stdout.write(`\n  run ${runIndex}: FAILED (exit ${child.status})`);
          continue;
        }
        const snapshotPath = join(pairRunsDir, `${app.id}.r${runIndex}.json`);
        copyFileSync(out, snapshotPath);
        const result = JSON.parse(readFileSync(snapshotPath, "utf8")) as RawResult;
        if (isFailedResult(result)) {
          failedRunResult = result;
          process.stdout.write(`\n  run ${runIndex}: build failed`);
          break;
        }
        successes.push(result);
        process.stdout.write(`\n  run ${runIndex}: ok`);
      }

      if (failedRunResult) {
        writeFileSync(out, JSON.stringify(failedRunResult, null, 2));
        process.stdout.write(` — BUILD FAILED (${Date.now() - pairStart}ms)\n`);
        continue;
      }
      if (successes.length === 0) {
        failures++;
        process.stdout.write(` — FAILED (${Date.now() - pairStart}ms)\n`);
        continue;
      }
      const aggregated = aggregateRuns(successes);
      const stability = aggregated.stability ?? {
        runs: successes.length,
        failedRuns: 0,
        frameCvPercent: 0,
        fpsCvPercent: 0,
        rssCvPercent: 0,
      };
      aggregated.stability = {
        ...stability,
        runs: successes.length,
        failedRuns: spawnFailures,
      };
      writeFileSync(out, JSON.stringify(aggregated, null, 2));
      process.stdout.write(
        ` — ok ${successes.length}/${options.runs} runs, ${stability.frameCvPercent}% frame CV (${Date.now() - pairStart}ms)\n`,
      );
    }
  }

  const elapsedS = Math.round((Date.now() - startedAt) / 1000);
  if (failures > 0) {
    process.stdout.write(`${failures} pair(s) failed — see stderr above (${elapsedS}s total)\n`);
    process.exit(1);
  }
  process.stdout.write(
    `all runs complete in ${elapsedS}s — run \`pnpm compare\` to build the report\n`,
  );
}

main();
