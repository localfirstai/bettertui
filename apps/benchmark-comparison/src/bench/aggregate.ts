import type { AppMetrics } from "./bench.types";

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function mean(values: number[]): number {
  let sum = 0;
  for (const v of values) sum += v;
  return values.length === 0 ? 0 : sum / values.length;
}

function cvPercent(values: number[]): number {
  const m = mean(values);
  if (m <= 0) return 0;
  let variance = 0;
  for (const v of values) variance += (v - m) ** 2;
  return (Math.sqrt(variance / values.length) / m) * 100;
}

function rounded(value: number, decimals = 3): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function medianNullable(values: Array<number | null>): number | null {
  const present = values.filter((v): v is number => v !== null);
  return present.length === 0 ? null : rounded(median(present));
}

/**
 * Collapse N per-process AppMetrics runs into one robust result: every
 * headline number is the element-wise median across runs, plus a `stability`
 * block describing how reproducible the run was (CV% of the metrics most
 * sensitive to machine noise). Optional fields absent from older run files
 * fall back to the first run that has them.
 */
export function aggregateRuns(runs: AppMetrics[]): AppMetrics {
  const base = runs[0];
  const num = (pick: (r: AppMetrics) => number) => rounded(median(runs.map(pick)));
  const nullable = (pick: (r: AppMetrics) => number | null) => medianNullable(runs.map(pick));

  return {
    framework: base.framework,
    app: base.app,
    nodeCount: base.nodeCount,
    importMs: num((r) => r.importMs),
    startupMs: num((r) => r.startupMs),
    renderMs: num((r) => r.renderMs),
    renderP95Ms: num((r) => r.renderP95Ms),
    frameGenerateMs: num((r) => r.frameGenerateMs),
    frameP95Ms: num((r) => r.frameP95Ms),
    updateLatencyMs: num((r) => r.updateLatencyMs),
    updateP95Ms: num((r) => r.updateP95Ms),
    inputLatencyMs: nullable((r) => r.inputLatencyMs),
    scrollLatencyMs: nullable((r) => r.scrollLatencyMs),
    fps: num((r) => r.fps),
    animationSmoothness: num((r) => r.animationSmoothness),
    cpuPercent: num((r) => r.cpuPercent),
    terminalThroughputCps: num((r) => r.terminalThroughputCps),
    memoryRssMb: num((r) => r.memoryRssMb),
    memoryHeapMb: num((r) => r.memoryHeapMb),
    memoryRssPeakMb: num((r) => r.memoryRssPeakMb ?? r.memoryRssMb),
    continuousRenderCostMb: num((r) => r.continuousRenderCostMb),
    stats: base.stats,
    stability: {
      runs: runs.length,
      failedRuns: 0,
      frameCvPercent: rounded(cvPercent(runs.map((r) => r.frameGenerateMs)), 2),
      fpsCvPercent: rounded(cvPercent(runs.map((r) => r.fps)), 2),
      rssCvPercent: rounded(cvPercent(runs.map((r) => r.memoryRssMb)), 2),
    },
    samples: base.samples,
  };
}
