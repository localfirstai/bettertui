import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { AppMetrics, ComparisonReport, RawResult } from "./bench.types";

const APP_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const HISTORY_DIR = join(APP_ROOT, "results", "history");

interface MetricSpec {
  key: string;
  label: string;
  pick: (m: AppMetrics) => number;
  lowerIsBetter: boolean;
  format: (v: number) => string;
}

const METRICS: MetricSpec[] = [
  {
    key: "frameGenerateMs",
    label: "dirty frame",
    pick: (m) => m.frameGenerateMs,
    lowerIsBetter: true,
    format: (v) => `${v.toFixed(2)}ms`,
  },
  {
    key: "updateLatencyMs",
    label: "single update",
    pick: (m) => m.updateLatencyMs,
    lowerIsBetter: true,
    format: (v) => `${v.toFixed(2)}ms`,
  },
  {
    key: "fps",
    label: "fps",
    pick: (m) => m.fps,
    lowerIsBetter: false,
    format: (v) => v.toFixed(1),
  },
  {
    key: "memoryRssMb",
    label: "rss",
    pick: (m) => m.memoryRssMb,
    lowerIsBetter: true,
    format: (v) => `${v.toFixed(0)}MB`,
  },
];

function isFailed(result: RawResult): result is import("./bench.types").FailedRunResult {
  return (result as import("./bench.types").FailedRunResult).error !== undefined;
}

function listArchives(): string[] {
  if (!existsSync(HISTORY_DIR)) return [];
  return readdirSync(HISTORY_DIR).sort();
}

function loadReport(dir: string): ComparisonReport | null {
  const path = join(HISTORY_DIR, dir, "comparison.json");
  if (!existsSync(path)) return null;
  return JSON.parse(readFileSync(path, "utf8")) as ComparisonReport;
}

function main(): void {
  const archives = listArchives();
  if (archives.length < 2) {
    process.stdout.write(
      `need 2 archived runs to diff, found ${archives.length} — archives are created by \`pnpm compare\`\n`,
    );
    return;
  }
  const baseDir = archives[archives.length - 2];
  const targetDir = archives[archives.length - 1];
  const base = loadReport(baseDir);
  const target = loadReport(targetDir);
  if (!base || !target) {
    process.stdout.write("archive(s) missing comparison.json\n");
    return;
  }

  process.stdout.write(`Regression diff ${baseDir} → ${targetDir}\n`);
  process.stdout.write(`Adverse moves beyond ±10% are flagged.\n\n`);

  let flagged = 0;
  for (const targetResult of target.results) {
    const baseResult = base.results.find((r) => r.app.id === targetResult.app.id);
    if (!baseResult) continue;
    if (isFailed(baseResult.opentui) || isFailed(baseResult.bettertui)) continue;
    if (isFailed(targetResult.opentui) || isFailed(targetResult.bettertui)) continue;
    for (const framework of ["opentui", "bettertui"] as const) {
      const before = baseResult[framework] as AppMetrics;
      const after = targetResult[framework] as AppMetrics;
      const changes: string[] = [];
      for (const metric of METRICS) {
        const prev = metric.pick(before);
        const next = metric.pick(after);
        if (prev <= 0 || next <= 0) continue;
        const change = ((next - prev) / prev) * 100;
        const adverse = metric.lowerIsBetter ? change > 0 : change < 0;
        if (Math.abs(change) < 1) continue;
        const arrow = change > 0 ? "↑" : "↓";
        const mark = adverse && Math.abs(change) > 10 ? " ⚠ REGRESSED" : "";
        if (mark) flagged++;
        changes.push(
          `${metric.label} ${metric.format(prev)}→${metric.format(next)} (${arrow}${Math.abs(change).toFixed(1)}%)${mark}`,
        );
      }
      if (changes.length > 0) {
        process.stdout.write(`${targetResult.app.label} [${framework}]\n`);
        for (const change of changes) process.stdout.write(`  ${change}\n`);
      }
    }
  }

  process.stdout.write(
    flagged === 0 ? "\nno regressions beyond ±10%\n" : `\n${flagged} regression(s) flagged\n`,
  );
}

main();
