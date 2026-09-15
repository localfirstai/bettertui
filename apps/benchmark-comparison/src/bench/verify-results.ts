import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { AppMetrics, ComparisonReport, FailedRunResult, RawResult } from "./bench.types";
import { BENCH_APPS } from "./definitions";

const APP_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const COMPARISON_PATH = join(APP_ROOT, "results", "comparison.json");

const REQUIRED_METRICS: Array<
  keyof Pick<
    AppMetrics,
    | "importMs"
    | "startupMs"
    | "renderMs"
    | "renderP95Ms"
    | "frameGenerateMs"
    | "frameP95Ms"
    | "updateLatencyMs"
    | "updateP95Ms"
    | "fps"
    | "animationSmoothness"
    | "cpuPercent"
    | "terminalThroughputCps"
    | "memoryRssMb"
    | "memoryHeapMb"
    | "continuousRenderCostMb"
  >
> = [
  "importMs",
  "startupMs",
  "renderMs",
  "renderP95Ms",
  "frameGenerateMs",
  "frameP95Ms",
  "updateLatencyMs",
  "updateP95Ms",
  "fps",
  "animationSmoothness",
  "cpuPercent",
  "terminalThroughputCps",
  "memoryRssMb",
  "memoryHeapMb",
  "continuousRenderCostMb",
];

function isFailed(result: RawResult): result is FailedRunResult {
  return "error" in result;
}

function readReport(): ComparisonReport {
  if (!existsSync(COMPARISON_PATH)) {
    throw new Error(`comparison report missing at ${COMPARISON_PATH}`);
  }
  return JSON.parse(readFileSync(COMPARISON_PATH, "utf8")) as ComparisonReport;
}

function assertFiniteMetric(result: AppMetrics, metric: (typeof REQUIRED_METRICS)[number]): void {
  if (!Number.isFinite(result[metric])) {
    throw new Error(`${result.framework}/${result.app}: ${metric} must be a finite number`);
  }
}

function verifyResult(result: RawResult, expectedApp: (typeof BENCH_APPS)[number]): void {
  if (isFailed(result)) {
    if (result.error.trim().length === 0) {
      throw new Error(`${expectedApp.id}: failed result must contain an error message`);
    }
    return;
  }

  if (result.app !== expectedApp.id) {
    throw new Error(`${result.framework}: expected ${expectedApp.id}, received ${result.app}`);
  }
  for (const metric of REQUIRED_METRICS) assertFiniteMetric(result, metric);
  if (result.memoryRssPeakMb !== undefined && !Number.isFinite(result.memoryRssPeakMb)) {
    throw new Error(
      `${result.framework}/${result.app}: memoryRssPeakMb must be finite when present`,
    );
  }
  if (
    result.samples.cleanCount === 0 ||
    result.samples.dirtyCount === 0 ||
    result.samples.updateCount === 0
  ) {
    throw new Error(`${result.framework}/${result.app}: core timing phases need samples`);
  }
  if (Boolean(expectedApp.supportsInput) !== (result.inputLatencyMs !== null)) {
    throw new Error(
      `${result.framework}/${result.app}: input latency does not match workload capability`,
    );
  }
  if (Boolean(expectedApp.supportsInput) !== result.samples.inputCount > 0) {
    throw new Error(
      `${result.framework}/${result.app}: input sample count does not match workload capability`,
    );
  }
  if (Boolean(expectedApp.supportsScroll) !== (result.scrollLatencyMs !== null)) {
    throw new Error(
      `${result.framework}/${result.app}: scroll latency does not match workload capability`,
    );
  }
  if (Boolean(expectedApp.supportsScroll) !== result.samples.scrollCount > 0) {
    throw new Error(
      `${result.framework}/${result.app}: scroll sample count does not match workload capability`,
    );
  }
}

function main(): void {
  const report = readReport();
  if (report.results.length !== BENCH_APPS.length) {
    throw new Error(`expected ${BENCH_APPS.length} workloads, received ${report.results.length}`);
  }

  for (const expectedApp of BENCH_APPS) {
    const comparison = report.results.find((result) => result.app.id === expectedApp.id);
    if (!comparison) throw new Error(`missing ${expectedApp.id} from comparison report`);
    verifyResult(comparison.opentui, expectedApp);
    verifyResult(comparison.bettertui, expectedApp);
  }

  process.stdout.write(`verified ${report.results.length} workloads and every published metric\n`);
}

main();
