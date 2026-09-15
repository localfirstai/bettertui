import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { AppComparison, AppMetrics, ComparisonReport, RawResult } from "./bench.types";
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

/**
 * Noise band for verdicts, in percent: at least 5%, widened to twice the
 * worse framework's cross-run frame-time CV when stability data exists.
 */
function noiseBandPercent(ot: AppMetrics, bt: AppMetrics): number {
  const cv = Math.max(ot.stability?.frameCvPercent ?? 0, bt.stability?.frameCvPercent ?? 0);
  return Math.max(5, Math.min(50, 2 * cv));
}

function verdictOf(bt: number, ot: number, bandPercent: number): string {
  if (ot === 0) return "—";
  const ratio = bt / ot;
  if (Math.abs(1 - ratio) * 100 < bandPercent) return `Even (<${bandPercent.toFixed(0)}%)`;
  const factor = ratio < 1 ? 1 / ratio : ratio;
  const winner = ratio < 1 ? "BT" : "OT";
  return `${winner} ${factor.toFixed(2)}x`;
}

function parityWarnings({ app, opentui: ot, bettertui: bt }: AppComparison): string[] {
  if (isFailed(ot) || isFailed(bt)) return [];
  const maxNodes = Math.max(ot.nodeCount, bt.nodeCount);
  if (maxNodes === 0) return [];
  const drift = Math.abs(ot.nodeCount - bt.nodeCount) / maxNodes;
  if (drift > 0.1) {
    return [
      `- ${app.label}: nodeCount drift ${Math.round(drift * 100)}% (OT ${ot.nodeCount} vs BT ${bt.nodeCount}) — workloads may not be identical`,
    ];
  }
  return [];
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

  const historyDir = join(RESULTS_DIR, "history", new Date().toISOString().replace(/[-:.]/g, ""));
  mkdirSync(historyDir, { recursive: true });
  copyFileSync(outPath, join(historyDir, "comparison.json"));

  const parity = results.flatMap(parityWarnings);

  const lines: string[] = [];
  lines.push("# OpenTUI vs BetterTUI — measured results");
  lines.push("");
  lines.push(
    `Runtime: ${manifest.runtime} ${manifest.runtimeVersion} · ${manifest.os} · ${manifest.arch} · ${manifest.cpuModel}`,
  );
  lines.push(
    `Load average at start: ${manifest.loadavg.join(" / ")} · ${manifest.runsPlanned} run(s) per pair`,
  );
  for (const meta of manifest.frameworks) {
    lines.push(
      `- ${meta.package}@${meta.version} — ${meta.bundleKb} KiB on disk (${meta.bundlePackages.join(" + ")})`,
    );
  }
  lines.push("");
  lines.push(
    "Headline values are medians across in-process samples AND repeated fresh-process runs.",
  );
  lines.push(
    "Verdict noise band: max(5%, 2× cross-run frame CV) — smaller gaps are reported as Even.",
  );
  lines.push("");
  lines.push(
    "| App | import OT/BT | startup OT/BT | dirty frame OT/BT | verdict | update OT/BT | fps OT/BT | rss OT/BT | runs OT/BT | frame CV% OT/BT |",
  );
  lines.push("|---|---|---|---|---|---|---|---|---|---|");
  for (const { app, opentui: ot, bettertui: bt } of results) {
    if (isFailed(ot) || isFailed(bt)) {
      lines.push(`| ${app.label} | ${cell(ot)} | ${cell(bt)} | — | — | — | — | — | — | — |`);
      continue;
    }
    const band = noiseBandPercent(ot, bt);
    const runs = (m: AppMetrics) => m.stability?.runs ?? 1;
    const cv = (m: AppMetrics) => m.stability?.frameCvPercent?.toFixed(1) ?? "—";
    lines.push(
      `| ${app.label} | ${fmtMs(ot.importMs)}/${fmtMs(bt.importMs)} | ${fmtMs(ot.startupMs)}/${fmtMs(bt.startupMs)} | ${fmtMs(ot.frameGenerateMs)}/${fmtMs(bt.frameGenerateMs)} | ${verdictOf(bt.frameGenerateMs, ot.frameGenerateMs, band)} | ${fmtMs(ot.updateLatencyMs)}/${fmtMs(bt.updateLatencyMs)} | ${ot.fps.toFixed(1)}/${bt.fps.toFixed(1)} | ${ot.memoryRssMb.toFixed(0)}/${bt.memoryRssMb.toFixed(0)} | ${runs(ot)}/${runs(bt)} | ${cv(ot)}/${cv(bt)} |`,
    );
  }
  lines.push("");
  if (parity.length > 0) {
    lines.push("## Parity warnings");
    lines.push(...parity);
    lines.push("");
  }
  const failures = results.filter(({ opentui: ot, bettertui: bt }) => isFailed(ot) || isFailed(bt));
  if (failures.length > 0) {
    lines.push("## Failures");
    for (const { app, opentui: ot, bettertui: bt } of failures) {
      if (isFailed(ot)) lines.push(`- OpenTUI could not build ${app.label}: ${ot.error}`);
      if (isFailed(bt)) lines.push(`- BetterTUI could not build ${app.label}: ${bt.error}`);
    }
    lines.push("");
  }
  lines.push("Archived to results/history/ — run `pnpm bench:diff` against the previous archive.");
  const summaryPath = join(RESULTS_DIR, "summary.md");
  writeFileSync(summaryPath, lines.join("\n"));
  process.stdout.write(`${lines.join("\n")}\n\n`);
  process.stdout.write(
    `wrote ${outPath}\nwrote ${summaryPath}\nwrote ${historyDir}/comparison.json\n`,
  );
}

main();
