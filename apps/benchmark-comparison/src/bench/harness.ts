import type { AppMetrics, BenchAppDef, FrameworkId, PhaseStats } from "./bench.types";
import {
  BURST_DURATION_MS,
  CLEAN_RENDER_FRAMES,
  DIRTY_FRAME_SAMPLES,
  INPUT_SAMPLES,
  SCROLL_SAMPLES,
  SMOOTHNESS_BUDGET_MS,
  TERMINAL_HEIGHT,
  TERMINAL_WIDTH,
  UPDATE_SAMPLES,
  WARMUP_FRAMES,
} from "./definitions";

/**
 * Handle over one benchmark app instance, produced by the per-framework
 * builders in `apps.opentui.ts` / `apps.bettertui.ts`.
 */
export interface AppHandle {
  nodeCount: number;
  supportsInput: boolean;
  supportsScroll: boolean;
  mutateOne(): void;
  mutateMany(): void;
  handleKey(): void;
  scroll(step: number): void;
  dispose(): void;
}

/**
 * Framework-agnostic operations the harness needs from the test renderer.
 * `renderFrame` may be sync (BetterTUI) or async (OpenTUI) — both are awaited
 * and wall-clock timed the same way.
 */
export interface MeasurementTarget {
  handle: AppHandle;
  renderFrame(): Promise<void> | void;
  pressKey(key: string): void;
}

const MIN_SAMPLES = 4;
const PHASE_TIME_CAP_MS = 8000;
const ESTIMATE_TIME_CAP_MS = 4000;
const BURST_MIN_MS = 400;
const BURST_HARD_CAP_MS = 30000;
const BURST_MAX_FRAMES = 200000;
const CELLS_PER_FRAME = TERMINAL_WIDTH * TERMINAL_HEIGHT;

const nextTick = () => new Promise<void>((resolve) => setImmediate(resolve));

function forceGc(): void {
  const bun = (globalThis as { Bun?: { gc?: (force: boolean) => void } }).Bun;
  bun?.gc?.(true);
}

function mean(values: number[]): number {
  if (values.length === 0) return 0;
  let sum = 0;
  for (const v of values) sum += v;
  return sum / values.length;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function p95(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.floor(0.95 * sorted.length));
  return sorted[idx];
}

function stddev(values: number[]): number {
  if (values.length < 2) return 0;
  const m = mean(values);
  let variance = 0;
  for (const v of values) variance += (v - m) ** 2;
  return Math.sqrt(variance / (values.length - 1));
}

function rounded(value: number, decimals = 3): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function phaseStats(times: number[]): PhaseStats {
  const m = mean(times);
  const sd = stddev(times);
  return {
    samples: times.length,
    meanMs: rounded(m),
    medianMs: rounded(median(times)),
    p95Ms: rounded(p95(times)),
    stddevMs: rounded(sd),
    cvPercent: rounded(m > 0 ? (sd / m) * 100 : 0, 2),
  };
}

/**
 * Shrink a planned sample count so a slow app cannot stall the phase:
 * `budgetMs / estimateMs` capped between MIN_SAMPLES and the planned count.
 */
function clampCount(planned: number, estimateMs: number, budgetMs: number): number {
  if (!Number.isFinite(estimateMs) || estimateMs <= 0) return planned;
  const affordable = Math.floor(budgetMs / estimateMs);
  return Math.max(MIN_SAMPLES, Math.min(planned, affordable));
}

async function collect(
  times: number[],
  planned: number,
  step: () => Promise<void> | void,
  capMs: number = PHASE_TIME_CAP_MS,
): Promise<void> {
  const start = performance.now();
  for (let i = 0; i < planned; i++) {
    const t0 = performance.now();
    await step();
    times.push(performance.now() - t0);
    if (performance.now() - start > capMs) break;
  }
}

async function estimate(step: () => Promise<void> | void, passes = 4): Promise<number> {
  const times: number[] = [];
  await collect(times, passes, step, ESTIMATE_TIME_CAP_MS);
  return median(times);
}

/**
 * Run the full post-startup measurement protocol for one app instance:
 * warmup → adaptive estimates → clean/dirty/update sampling → input/scroll
 * latency (when applicable) → sustained burst for fps/smoothness/cpu/memory.
 *
 * Headline time metrics are medians (robust against GC pauses and scheduler
 * noise); the full distributions are exposed via `stats`.
 *
 * `importMs` and `startupMs` are measured by the caller (process-level and
 * framework-specific) and merged into the result here.
 */
export async function measureApp(
  framework: FrameworkId,
  app: BenchAppDef,
  target: MeasurementTarget,
  processMetrics: { importMs: number; startupMs: number },
): Promise<AppMetrics> {
  const { handle } = target;
  const render = () => target.renderFrame();

  for (let i = 0; i < WARMUP_FRAMES; i++) {
    handle.mutateMany();
    await render();
  }

  const dirtyEstimate = await estimate(() => {
    handle.mutateMany();
    return render();
  });
  const cleanEstimate = await estimate(() => render());
  const updateEstimate = await estimate(() => {
    handle.mutateOne();
    return render();
  });

  const cleanTimes: number[] = [];
  await collect(cleanTimes, clampCount(CLEAN_RENDER_FRAMES, cleanEstimate, 3000), () => render());

  const dirtyTimes: number[] = [];
  await collect(dirtyTimes, clampCount(DIRTY_FRAME_SAMPLES, dirtyEstimate, 3000), () => {
    handle.mutateMany();
    return render();
  });

  const updateTimes: number[] = [];
  await collect(updateTimes, clampCount(UPDATE_SAMPLES, updateEstimate, 2000), () => {
    handle.mutateOne();
    return render();
  });

  let inputLatencyMs: number | null = null;
  let inputCount = 0;
  if (handle.supportsInput) {
    const inputEstimate = await estimate(() => {
      target.pressKey("a");
      return nextTick().then(render);
    });
    const inputTimes: number[] = [];
    await collect(inputTimes, clampCount(INPUT_SAMPLES, inputEstimate, 2000), () => {
      target.pressKey("a");
      return nextTick().then(render);
    });
    inputLatencyMs = rounded(median(inputTimes));
    inputCount = inputTimes.length;
  }

  let scrollLatencyMs: number | null = null;
  let scrollCount = 0;
  if (handle.supportsScroll) {
    const scrollEstimate = await estimate(() => {
      handle.scroll(3);
      return render();
    });
    const scrollTimes: number[] = [];
    await collect(scrollTimes, clampCount(SCROLL_SAMPLES, scrollEstimate, 1500), () => {
      handle.scroll(3);
      return render();
    });
    scrollLatencyMs = rounded(median(scrollTimes));
    scrollCount = scrollTimes.length;
  }

  forceGc();
  const rssBeforeBurst = process.memoryUsage.rss();
  const cpuBefore = process.cpuUsage();
  const burstStart = performance.now();
  const burstTargetMs = Math.min(BURST_DURATION_MS, Math.max(BURST_MIN_MS, dirtyEstimate * 8));
  const burstTimes: number[] = [];
  let burstElapsed = 0;
  let rssPeak = rssBeforeBurst;
  while (true) {
    const t0 = performance.now();
    handle.mutateMany();
    await render();
    burstTimes.push(performance.now() - t0);
    burstElapsed = performance.now() - burstStart;
    if (burstTimes.length % 32 === 0) {
      const rss = process.memoryUsage.rss();
      if (rss > rssPeak) rssPeak = rss;
    }
    if (burstTimes.length >= BURST_MAX_FRAMES) break;
    if (burstElapsed >= BURST_HARD_CAP_MS) break;
    if (burstElapsed >= burstTargetMs && burstTimes.length >= MIN_SAMPLES) break;
  }
  const cpuDelta = process.cpuUsage(cpuBefore);
  const cpuPercent = ((cpuDelta.user + cpuDelta.system) / 1000 / burstElapsed) * 100;
  const rssAfterBurst = process.memoryUsage.rss();
  if (rssAfterBurst > rssPeak) rssPeak = rssAfterBurst;

  forceGc();
  const mem = process.memoryUsage();
  const fps = burstTimes.length / (burstElapsed / 1000);
  const smoothFrames = burstTimes.filter((t) => t <= SMOOTHNESS_BUDGET_MS).length;

  return {
    framework,
    app: app.id,
    nodeCount: handle.nodeCount,
    importMs: rounded(processMetrics.importMs),
    startupMs: rounded(processMetrics.startupMs),
    renderMs: rounded(median(cleanTimes)),
    renderP95Ms: rounded(p95(cleanTimes)),
    frameGenerateMs: rounded(median(dirtyTimes)),
    frameP95Ms: rounded(p95(dirtyTimes)),
    updateLatencyMs: rounded(median(updateTimes)),
    updateP95Ms: rounded(p95(updateTimes)),
    inputLatencyMs,
    scrollLatencyMs,
    fps: rounded(fps, 2),
    animationSmoothness: rounded((smoothFrames / burstTimes.length) * 100, 2),
    cpuPercent: rounded(cpuPercent, 2),
    terminalThroughputCps: rounded(CELLS_PER_FRAME * fps),
    memoryRssMb: rounded(mem.rss / 1024 / 1024),
    memoryHeapMb: rounded(mem.heapUsed / 1024 / 1024),
    memoryRssPeakMb: rounded(rssPeak / 1024 / 1024),
    continuousRenderCostMb: rounded((rssAfterBurst - rssBeforeBurst) / 1024 / 1024),
    stats: {
      clean: phaseStats(cleanTimes),
      dirty: phaseStats(dirtyTimes),
      update: phaseStats(updateTimes),
    },
    samples: {
      cleanCount: cleanTimes.length,
      dirtyCount: dirtyTimes.length,
      updateCount: updateTimes.length,
      inputCount,
      scrollCount,
      burstFrames: burstTimes.length,
      burstMs: rounded(burstElapsed),
      cellsPerFrame: CELLS_PER_FRAME,
    },
  };
}
