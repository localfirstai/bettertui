import {
  type AppComparison,
  type AppMetrics,
  isFailed,
  measuredReport,
  metricsOf,
} from "@lib/bench";
import { useState } from "react";

type MetricKey = keyof Pick<
  AppMetrics,
  | "frameGenerateMs"
  | "renderMs"
  | "updateLatencyMs"
  | "inputLatencyMs"
  | "scrollLatencyMs"
  | "fps"
  | "animationSmoothness"
  | "memoryRssMb"
  | "memoryHeapMb"
  | "cpuPercent"
  | "terminalThroughputCps"
  | "importMs"
  | "startupMs"
  | "continuousRenderCostMb"
>;

interface MetricConfig {
  key: MetricKey;
  label: string;
  unit: string;
  lowerIsBetter: boolean;
  description: string;
  availability: "all" | "input" | "scroll";
}

const metrics: MetricConfig[] = [
  {
    key: "frameGenerateMs",
    label: "Dirty Frame",
    unit: "ms",
    lowerIsBetter: true,
    description: "Time to apply a bulk update and render the resulting frame.",
    availability: "all",
  },
  {
    key: "renderMs",
    label: "Clean Frame",
    unit: "ms",
    lowerIsBetter: true,
    description: "Time to render again when the app state has not changed.",
    availability: "all",
  },
  {
    key: "updateLatencyMs",
    label: "Single Update",
    unit: "ms",
    lowerIsBetter: true,
    description: "Time to update one node and render its visible result.",
    availability: "all",
  },
  {
    key: "inputLatencyMs",
    label: "Input Latency",
    unit: "ms",
    lowerIsBetter: true,
    description: "Time from a simulated keypress to the frame that reflects it.",
    availability: "input",
  },
  {
    key: "scrollLatencyMs",
    label: "Scroll Latency",
    unit: "ms",
    lowerIsBetter: true,
    description: "Time from a scroll step to the frame that reflects the new viewport.",
    availability: "scroll",
  },
  {
    key: "fps",
    label: "Frames Per Second",
    unit: "fps",
    lowerIsBetter: false,
    description: "Sustained dirty-frame rate during the benchmark burst.",
    availability: "all",
  },
  {
    key: "animationSmoothness",
    label: "Smoothness",
    unit: "%",
    lowerIsBetter: false,
    description: "Share of burst frames completed within the 16.67 ms frame budget.",
    availability: "all",
  },
  {
    key: "memoryRssMb",
    label: "Memory (RSS)",
    unit: "MB",
    lowerIsBetter: true,
    description: "Resident memory held by the process after the workload completes.",
    availability: "all",
  },
  {
    key: "memoryHeapMb",
    label: "Memory (Heap)",
    unit: "MB",
    lowerIsBetter: true,
    description: "JavaScript heap memory held after the workload completes.",
    availability: "all",
  },
  {
    key: "cpuPercent",
    label: "CPU",
    unit: "%",
    lowerIsBetter: true,
    description: "Process CPU use during the sustained dirty-frame burst.",
    availability: "all",
  },
  {
    key: "terminalThroughputCps",
    label: "Throughput",
    unit: "cells/s",
    lowerIsBetter: false,
    description: "Terminal cells pushed per second during the sustained burst.",
    availability: "all",
  },
  {
    key: "importMs",
    label: "Import",
    unit: "ms",
    lowerIsBetter: true,
    description: "Module load time in a fresh process.",
    availability: "all",
  },
  {
    key: "startupMs",
    label: "Startup",
    unit: "ms",
    lowerIsBetter: true,
    description: "Renderer creation, app construction, and first frame time.",
    availability: "all",
  },
  {
    key: "continuousRenderCostMb",
    label: "Render Mem Cost",
    unit: "MB",
    lowerIsBetter: true,
    description: "Change in resident memory across the sustained render burst.",
    availability: "all",
  },
];

type Winner = "bettertui" | "opentui" | "even" | "unavailable";

function hasComparableMeasurement(result: AppComparison, metric: MetricKey): boolean {
  const opentuiValue = metricsOf(result.opentui)?.[metric];
  const bettertuiValue = metricsOf(result.bettertui)?.[metric];
  return (
    typeof opentuiValue === "number" &&
    Number.isFinite(opentuiValue) &&
    typeof bettertuiValue === "number" &&
    Number.isFinite(bettertuiValue)
  );
}

function appsForMetric(metric: MetricConfig): AppComparison[] {
  if (metric.availability === "all") return measuredReport.results;
  return measuredReport.results.filter((result) => hasComparableMeasurement(result, metric.key));
}

function joinAppLabels(results: AppComparison[]): string {
  const labels = results.map((result) => result.app.label);
  if (labels.length < 2) return labels[0] ?? "no workloads";
  if (labels.length === 2) return `${labels[0]} and ${labels[1]}`;
  return `${labels.slice(0, -1).join(", ")}, and ${labels.at(-1)}`;
}

function formatValue(metric: MetricConfig, value: number | null): string {
  if (value === null) return "n/a";
  const { key, unit } = metric;
  if (key === "fps") return `${Math.round(value)} ${unit}`;
  if (key === "animationSmoothness") return `${value.toFixed(1)}${unit}`;
  if (key === "terminalThroughputCps") return `${(value / 1_000_000).toFixed(1)}M ${unit}`;
  if (key === "memoryRssMb" || key === "memoryHeapMb" || key === "continuousRenderCostMb")
    return `${value.toFixed(1)} ${unit}`;
  if (key === "cpuPercent") return `${value.toFixed(0)}${unit}`;
  if (value < 1) return `${(value * 1000).toFixed(0)}µs`;
  return `${value.toFixed(2)}${unit}`;
}

function comparisonSummary(
  metric: MetricConfig,
  opentuiValue: number | null,
  bettertuiValue: number | null,
): { winner: Winner; label: string; detail: string } {
  if (opentuiValue === null || bettertuiValue === null) {
    return {
      winner: "unavailable",
      label: "No comparable result",
      detail: "This workload does not produce values for both frameworks.",
    };
  }
  if (opentuiValue === bettertuiValue) {
    return {
      winner: "even",
      label: "Same measured value",
      detail: `Both frameworks recorded ${formatValue(metric, opentuiValue)}.`,
    };
  }

  const bettertuiWins = metric.lowerIsBetter
    ? bettertuiValue < opentuiValue
    : bettertuiValue > opentuiValue;
  const winner = bettertuiWins ? "bettertui" : "opentui";
  const winnerName = bettertuiWins ? "BetterTUI" : "OpenTUI";
  const winningValue = bettertuiWins ? bettertuiValue : opentuiValue;
  const otherValue = bettertuiWins ? opentuiValue : bettertuiValue;
  const differencePercent = Math.abs((otherValue - winningValue) / otherValue) * 100;
  const direction = metric.lowerIsBetter ? "lower" : "higher";
  const difference =
    Number.isFinite(differencePercent) && differencePercent >= 1
      ? `${differencePercent.toFixed(0)}% ${direction}`
      : `a marginally ${direction} value`;

  return {
    winner,
    label: `${winnerName}: ${difference}`,
    detail: `${winnerName} records ${formatValue(metric, winningValue)} compared with ${formatValue(metric, otherValue)}.`,
  };
}

export function SideBySide() {
  const [selectedMetric, setSelectedMetric] = useState<MetricKey>("frameGenerateMs");
  const [selectedApp, setSelectedApp] = useState<string>("large-tree");
  const config = metrics.find((metric) => metric.key === selectedMetric) ?? metrics[0];
  const compatibleApps = appsForMetric(config);
  const appOptions = compatibleApps.map((result) => ({
    id: result.app.id,
    label: result.app.label,
  }));
  const availabilityNote =
    config.availability === "all"
      ? null
      : `${config.label} is measured only on ${joinAppLabels(compatibleApps)} because the other workloads do not exercise ${config.availability === "input" ? "keypress handling" : "a scroll viewport"}.`;

  const row = measuredReport.results.find((result) => result.app.id === selectedApp);
  const data = {
    ot: metricsOf(row?.opentui),
    bt: metricsOf(row?.bettertui),
    otFailed: isFailed(row?.opentui),
  };
  const otVal = data.ot?.[selectedMetric] ?? null;
  const btVal = data.bt?.[selectedMetric] ?? null;
  const maxVal = Math.max(otVal ?? 0, btVal ?? 0, 0.000001);
  const otPct = otVal === null ? 0 : (otVal / maxVal) * 100;
  const btPct = btVal === null ? 0 : (btVal / maxVal) * 100;
  const comparison = comparisonSummary(config, otVal, btVal);

  const selectMetric = (metricKey: MetricKey) => {
    const nextMetric = metrics.find((metric) => metric.key === metricKey) ?? metrics[0];
    const nextApps = appsForMetric(nextMetric);
    setSelectedMetric(metricKey);
    if (!nextApps.some((result) => result.app.id === selectedApp)) {
      setSelectedApp(nextApps[0]?.app.id ?? selectedApp);
    }
  };

  return (
    <div className="mx-auto max-w-3xl">
      <div className="rounded-xl border border-border bg-card p-6 shadow-sm dark:border-white/15 md:p-8">
        <div className="mb-5 flex flex-wrap gap-2">
          {metrics.map((metric) => (
            <button
              type="button"
              key={metric.key}
              onClick={() => selectMetric(metric.key)}
              aria-pressed={selectedMetric === metric.key}
              title={metric.description}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                selectedMetric === metric.key
                  ? "border border-terminal/25 bg-terminal-muted text-terminal"
                  : "border border-transparent bg-muted text-foreground hover:border-border hover:bg-muted/70"
              }`}
            >
              {metric.label}
            </button>
          ))}
        </div>

        <div className="mb-6 rounded-xl border border-border bg-muted/50 p-4 dark:border-white/10">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="font-mono text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Selected metric
              </p>
              <h3 className="mt-1 text-lg font-semibold text-foreground">
                {config.label}
                <span className="ml-2 font-mono text-sm font-medium text-muted-foreground">
                  {config.unit}
                </span>
              </h3>
            </div>
            <span
              className={`w-fit rounded-full px-2.5 py-1 font-mono text-xs font-semibold ${
                config.lowerIsBetter
                  ? "border border-terminal/25 bg-terminal-muted/60 text-terminal"
                  : "border border-border bg-card text-foreground"
              }`}
            >
              {config.lowerIsBetter ? "Lower is better" : "Higher is better"}
            </span>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{config.description}</p>
          <p className="mt-2 font-mono text-xs text-muted-foreground">
            {config.lowerIsBetter ? "Shorter bars are better." : "Longer bars are better."}
          </p>
        </div>

        <div className="mb-6 rounded-xl border border-border bg-card p-4 shadow-sm dark:border-white/10">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0 flex-1">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="app-select"
                  className="text-xs font-medium uppercase tracking-wider text-muted-foreground"
                >
                  Choose a benchmark app
                </label>
                <span className="rounded-full border border-terminal/25 bg-terminal-muted/60 px-2 py-0.5 font-mono text-[0.65rem] font-semibold text-terminal">
                  Click to change
                </span>
              </div>
              <div className="relative">
                <select
                  id="app-select"
                  value={selectedApp}
                  onChange={(event) => setSelectedApp(event.target.value)}
                  aria-describedby="app-select-hint"
                  className="w-full cursor-pointer appearance-none rounded-lg border border-terminal/40 bg-terminal-muted/35 px-4 py-3 pr-12 font-mono text-base font-semibold text-foreground shadow-sm ring-1 ring-terminal/15 transition-colors hover:border-terminal/70 hover:bg-terminal-muted/55 focus:border-terminal focus:outline-none focus:ring-2 focus:ring-terminal/30"
                >
                  {appOptions.map((app) => (
                    <option key={app.id} value={app.id}>
                      {app.label}
                    </option>
                  ))}
                </select>
                <span
                  className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-terminal"
                  aria-hidden="true"
                >
                  <span className="text-xl leading-none">⌄</span>
                </span>
              </div>
              <p id="app-select-hint" className="mt-2 text-sm text-muted-foreground">
                {config.availability === "all"
                  ? "Click the menu to compare another benchmark workload."
                  : `Choose from the apps compatible with ${config.label}.`}
              </p>
            </div>
            <span className="w-fit rounded-full border border-border bg-muted px-2.5 py-1 font-mono text-xs text-muted-foreground">
              {appOptions.length} {config.availability === "all" ? "benchmark" : "compatible"}{" "}
              {appOptions.length === 1 ? "app" : "apps"}
            </span>
          </div>
          {availabilityNote ? (
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{availabilityNote}</p>
          ) : null}
        </div>

        {data.otFailed ? (
          <div className="mb-6 rounded-lg border border-terminal/25 bg-terminal-muted/35 p-4 text-center text-sm text-foreground">
            OpenTUI could not construct this app &mdash; it hit its native renderable cap (16,382).
            Only BetterTUI numbers are available for this workload.
          </div>
        ) : null}

        <div className="space-y-4" aria-live="polite">
          <div>
            <div className="mb-1 flex items-center justify-between text-xs font-medium text-foreground">
              <span>OpenTUI</span>
              <span className="font-mono">{formatValue(config, otVal)}</span>
            </div>
            <div className="h-6 overflow-hidden rounded-md border border-border bg-muted">
              <div
                className="h-full rounded-md bg-muted-foreground/55 transition-all duration-500"
                style={{ width: `${otPct}%` }}
              />
            </div>
          </div>
          <div>
            <div className="mb-1 flex items-center justify-between text-xs font-medium text-terminal">
              <span>BetterTUI</span>
              <span className="font-mono">{formatValue(config, btVal)}</span>
            </div>
            <div className="h-6 overflow-hidden rounded-md border border-terminal/25 bg-terminal-muted/40">
              <div
                className="h-full rounded-md bg-terminal transition-all duration-500"
                style={{ width: `${btPct}%` }}
              />
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium text-foreground">{comparison.label}</p>
            <p className="mt-1 text-xs text-muted-foreground">{comparison.detail}</p>
          </div>
          <span
            className={`w-fit rounded-full px-3 py-1 font-mono text-xs font-semibold ${
              comparison.winner === "bettertui"
                ? "border border-terminal/25 bg-terminal-muted/70 text-terminal"
                : comparison.winner === "opentui"
                  ? "border border-border bg-muted text-foreground"
                  : "border border-border bg-muted text-muted-foreground"
            }`}
          >
            {comparison.winner === "unavailable" ? "Not comparable" : comparison.label}
          </span>
        </div>

        <p className="mt-4 text-center text-xs text-muted-foreground">
          Values are medians across sampled frames and repeated fresh processes.
        </p>
      </div>
    </div>
  );
}
