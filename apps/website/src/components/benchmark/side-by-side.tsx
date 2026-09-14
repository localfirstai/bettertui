import { type AppMetrics, isFailed, measuredReport, metricsOf } from "@lib/bench";
import { useMemo, useState } from "react";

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
}

const metrics: MetricConfig[] = [
  {
    key: "frameGenerateMs",
    label: "Dirty Frame",
    unit: "ms",
    lowerIsBetter: true,
  },
  { key: "renderMs", label: "Clean Frame", unit: "ms", lowerIsBetter: true },
  {
    key: "updateLatencyMs",
    label: "Single Update",
    unit: "ms",
    lowerIsBetter: true,
  },
  {
    key: "inputLatencyMs",
    label: "Input Latency",
    unit: "ms",
    lowerIsBetter: true,
  },
  {
    key: "scrollLatencyMs",
    label: "Scroll Latency",
    unit: "ms",
    lowerIsBetter: true,
  },
  { key: "fps", label: "Frames Per Second", unit: "fps", lowerIsBetter: false },
  {
    key: "animationSmoothness",
    label: "Smoothness",
    unit: "%",
    lowerIsBetter: false,
  },
  {
    key: "memoryRssMb",
    label: "Memory (RSS)",
    unit: "MB",
    lowerIsBetter: true,
  },
  {
    key: "memoryHeapMb",
    label: "Memory (Heap)",
    unit: "MB",
    lowerIsBetter: true,
  },
  { key: "cpuPercent", label: "CPU", unit: "%", lowerIsBetter: true },
  {
    key: "terminalThroughputCps",
    label: "Throughput",
    unit: "cells/s",
    lowerIsBetter: false,
  },
  { key: "importMs", label: "Import", unit: "ms", lowerIsBetter: true },
  { key: "startupMs", label: "Startup", unit: "ms", lowerIsBetter: true },
  {
    key: "continuousRenderCostMb",
    label: "Render Mem Cost",
    unit: "MB",
    lowerIsBetter: true,
  },
];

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

export function SideBySide() {
  const [selectedMetric, setSelectedMetric] = useState<MetricKey>("frameGenerateMs");
  const [selectedApp, setSelectedApp] = useState<string>("large-tree");

  const appOptions = measuredReport.results.map((r) => ({
    id: r.app.id,
    label: r.app.label,
  }));

  const data = useMemo(() => {
    const row = measuredReport.results.find((r) => r.app.id === selectedApp);
    return {
      ot: metricsOf(row?.opentui),
      bt: metricsOf(row?.bettertui),
      otFailed: isFailed(row?.opentui),
    };
  }, [selectedApp]);

  const config = metrics.find((m) => m.key === selectedMetric) ?? metrics[0];
  const otVal = data.ot?.[selectedMetric] ?? null;
  const btVal = data.bt?.[selectedMetric] ?? null;
  const maxVal = Math.max(otVal ?? 0, btVal ?? 0, 0.000001);
  const otPct = otVal === null ? 0 : (otVal / maxVal) * 100;
  const btPct = btVal === null ? 0 : (btVal / maxVal) * 100;

  let winner: "bettertui" | "opentui" | "even" | "unavailable" = "unavailable";
  if (otVal !== null && btVal !== null) {
    const better = config.lowerIsBetter ? btVal < otVal : btVal > otVal;
    const even = otVal === btVal;
    winner = even ? "even" : better ? "bettertui" : "opentui";
  }

  const winnerLabel =
    winner === "bettertui"
      ? "BetterTUI faster"
      : winner === "opentui"
        ? "OpenTUI faster"
        : winner === "even"
          ? "Dead even"
          : "Not measurable";

  return (
    <div className="mx-auto max-w-3xl">
      <div className="rounded-xl border border-border bg-card/50 p-6 backdrop-blur-sm md:p-8">
        {/* Controls */}
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            {metrics.map((m) => (
              <button
                type="button"
                key={m.key}
                onClick={() => setSelectedMetric(m.key)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  selectedMetric === m.key
                    ? "bg-terminal-muted text-terminal"
                    : "bg-muted text-muted-foreground hover:bg-muted/70 hover:text-foreground"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mb-6">
          <label
            htmlFor="app-select"
            className="mb-2 block text-xs font-medium uppercase tracking-wider text-muted-foreground"
          >
            Benchmark app
          </label>
          <select
            id="app-select"
            value={selectedApp}
            onChange={(e) => setSelectedApp(e.target.value)}
            className="w-full rounded-md border border-border bg-background px-3 py-2 font-mono text-sm focus:border-terminal focus:outline-none"
          >
            {appOptions.map((a) => (
              <option key={a.id} value={a.id}>
                {a.label}
              </option>
            ))}
          </select>
        </div>

        {/* Result */}
        {data.otFailed ? (
          <div className="rounded-lg border border-border/60 bg-muted/30 p-4 text-center text-sm text-muted-foreground">
            OpenTUI could not construct this app &mdash; it hit its native renderable cap (16,382).
            Only BetterTUI numbers are available for this workload.
          </div>
        ) : null}

        <div className="space-y-4">
          <div>
            <div className="mb-1 flex items-center justify-between text-xs text-muted-foreground">
              <span>OpenTUI</span>
              <span className="font-mono">{formatValue(config, otVal)}</span>
            </div>
            <div className="h-6 rounded-md bg-muted-foreground/10">
              <div
                className="h-full rounded-md bg-muted-foreground/40 transition-all duration-500"
                style={{ width: `${otPct}%` }}
              />
            </div>
          </div>
          <div>
            <div className="mb-1 flex items-center justify-between text-xs font-medium text-terminal">
              <span>BetterTUI</span>
              <span className="font-mono">{formatValue(config, btVal)}</span>
            </div>
            <div className="h-6 rounded-md bg-terminal-muted/10">
              <div
                className="h-full rounded-md bg-terminal transition-all duration-500"
                style={{ width: `${btPct}%` }}
              />
            </div>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-between border-t border-border pt-4">
          <span className="text-sm text-muted-foreground">{config.label}</span>
          <span
            className={`rounded-full px-3 py-1 font-mono text-xs font-semibold ${
              winner === "bettertui"
                ? "bg-terminal-muted/60 text-terminal"
                : winner === "opentui"
                  ? "bg-muted text-muted-foreground"
                  : "bg-muted/50 text-muted-foreground"
            }`}
          >
            {winnerLabel}
          </span>
        </div>

        <p className="mt-4 text-center text-xs text-muted-foreground">
          Values are means over the measured sample window; input and scroll latency only exist for
          apps that use them.
        </p>
      </div>
    </div>
  );
}
