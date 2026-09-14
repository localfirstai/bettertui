import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { AppComparison, ComparisonReport, RawResult } from "./bench.types";
import { BENCH_APPS } from "./definitions";

const APP_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const RESULTS_DIR = join(APP_ROOT, "results");

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, "utf8")) as T;
}

function isFailed(result: RawResult): result is import("./bench.types").FailedRunResult {
  return (result as import("./bench.types").FailedRunResult).error !== undefined;
}

function fmtMs(value: number | null): string {
  if (value === null) return "—";
  return value >= 100 ? value.toFixed(0) : value.toFixed(2);
}

function cell(result: RawResult): string {
  return isFailed(result) ? "BUILD FAILED" : "ok";
}

function fmtRatio(bettertui: number, opentui: number, higherIsBetter = false): string {
  if (opentui === 0) return "—";
  const ratio = bettertui / opentui;
  const better = higherIsBetter ? ratio > 1 : ratio < 1;
  return `${ratio.toFixed(2)}x ${better ? "(BT)" : "(OT)"}`;
}

function main(): void {
  const manifestPath = join(RESULTS_DIR, "manifest.json");
  if (!existsSync(manifestPath)) {
    process.stderr.write("manifest.json missing — run `pnpm bench` first\n");
    process.exit(1);
  }
  const manifest = readJson<ComparisonReport["manifest"]>(manifestPath);

  const results: AppComparison[] = [];
  const missing: string[] = [];
  for (const app of BENCH_APPS) {
    const otPath = join(RESULTS_DIR, "raw", "opentui", `${app.id}.json`);
    const btPath = join(RESULTS_DIR, "raw", "bettertui", `${app.id}.json`);
    if (!existsSync(otPath) || !existsSync(btPath)) {
      missing.push(app.id);
      continue;
    }
    results.push({
      app,
      opentui: readJson<RawResult>(otPath),
      bettertui: readJson<RawResult>(btPath),
    });
  }
  if (missing.length > 0) {
    process.stderr.write(`missing raw results for: ${missing.join(", ")}\n`);
  }

  const report: ComparisonReport = { manifest, results };
  const outPath = join(RESULTS_DIR, "comparison.json");
  writeFileSync(outPath, JSON.stringify(report, null, 2));

  const lines: string[] = [];
  lines.push("# OpenTUI vs BetterTUI — measured results");
  lines.push("");
  lines.push(
    `Runtime: ${manifest.runtime} ${manifest.runtimeVersion} · ${manifest.os} · ${manifest.arch} · ${manifest.cpuModel}`,
  );
  for (const meta of manifest.frameworks) {
    lines.push(
      `- ${meta.package}@${meta.version} — ${meta.bundleKb} KiB on disk (${meta.bundlePackages.join(" + ")})`,
    );
  }
  lines.push("");
  lines.push(
    "| App | import OT/BT | startup OT/BT | dirty frame OT/BT | ratio | update OT/BT | fps OT/BT | rss OT/BT |",
  );
  lines.push("|---|---|---|---|---|---|---|---|");
  for (const { app, opentui: ot, bettertui: bt } of results) {
    if (isFailed(ot) || isFailed(bt)) {
      lines.push(`| ${app.label} | ${cell(ot)} | ${cell(bt)} | — | — | — | — | — |`);
      continue;
    }
    lines.push(
      `| ${app.label} | ${fmtMs(ot.importMs)}/${fmtMs(bt.importMs)} | ${fmtMs(ot.startupMs)}/${fmtMs(bt.startupMs)} | ${fmtMs(ot.frameGenerateMs)}/${fmtMs(bt.frameGenerateMs)} | ${fmtRatio(bt.frameGenerateMs, ot.frameGenerateMs)} | ${fmtMs(ot.updateLatencyMs)}/${fmtMs(bt.updateLatencyMs)} | ${ot.fps.toFixed(1)}/${bt.fps.toFixed(1)} | ${ot.memoryRssMb.toFixed(0)}/${bt.memoryRssMb.toFixed(0)} |`,
    );
  }
  lines.push("");
  const failures = results.filter(({ opentui: ot, bettertui: bt }) => isFailed(ot) || isFailed(bt));
  if (failures.length > 0) {
    lines.push("## Failures");
    for (const { app, opentui: ot, bettertui: bt } of failures) {
      if (isFailed(ot)) lines.push(`- OpenTUI could not build ${app.label}: ${ot.error}`);
      if (isFailed(bt)) lines.push(`- BetterTUI could not build ${app.label}: ${bt.error}`);
    }
    lines.push("");
  }
  const summaryPath = join(RESULTS_DIR, "summary.md");
  writeFileSync(summaryPath, lines.join("\n"));
  process.stdout.write(`${lines.join("\n")}\n\n`);
  process.stdout.write(`wrote ${outPath}\nwrote ${summaryPath}\n`);
}

main();
