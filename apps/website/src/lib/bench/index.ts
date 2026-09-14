import type { AppMetrics, RawResult } from "./bench.types";
import { measuredReport } from "./measuredData";

export type {
  AppComparison,
  AppMetrics,
  BenchAppDef,
  ComparisonReport,
  FailedRunResult,
  FrameworkId,
  FrameworkMeta,
  RawResult,
  RunManifest,
} from "./bench.types";
export { METRIC_COUNT, OPENTUI_RENDERABLE_CAP } from "./definitions";
export { measuredReport } from "./measuredData";

export function isFailed(result: RawResult | undefined): result is FailedRunLike {
  return result !== undefined && "error" in result && typeof result.error === "string";
}

interface FailedRunLike {
  error: string;
}

export function metricsOf(result: RawResult | undefined): AppMetrics | undefined {
  return result !== undefined && "frameGenerateMs" in result ? result : undefined;
}

export function comparisonFor(appId: string): AppComparison | undefined {
  return measuredReport.results.find((r) => r.app.id === appId);
}

/**
 * Relative difference for display: positive means BetterTUI is better
 * (faster / smaller for lower-is-better, higher for higher-is-better).
 */
export function improvementPercent(
  opentui: number,
  bettertui: number,
  lowerIsBetter: boolean,
): { percent: number; bettertuiWins: boolean } {
  if (opentui <= 0) return { percent: 0, bettertuiWins: false };
  const ratio = bettertui / opentui;
  const bettertuiWins = lowerIsBetter ? ratio < 1 : ratio > 1;
  const percent = Math.abs((1 - ratio) * 100);
  return { percent, bettertuiWins };
}
