export type FrameworkId = "opentui" | "bettertui";

export interface BenchAppDef {
  id: string;
  label: string;
  description: string;
  scale?: number;
}

export interface AppMetrics {
  framework: FrameworkId;
  app: string;
  nodeCount: number;

  /** Module load time in a fresh process. */
  importMs: number;
  /** Renderer creation + app build + first frame. */
  startupMs: number;

  /** Clean frame (no state changes) mean. */
  renderMs: number;
  renderP95Ms: number;
  /** Dirty frame (bulk mutation + render) mean. */
  frameGenerateMs: number;
  frameP95Ms: number;
  /** Single-node mutation + render mean. */
  updateLatencyMs: number;
  updateP95Ms: number;
  /** Keypress through the real input pipeline → frame. Null when the app has no input. */
  inputLatencyMs: number | null;
  /** Scroll step → frame. Null when the app has no scroll viewport. */
  scrollLatencyMs: number | null;

  /** Sustained dirty-frame rate over the burst window. */
  fps: number;
  /** Percentage of burst frames within the 16.67 ms budget. */
  animationSmoothness: number;
  /** Process CPU during the burst (100 = one core). */
  cpuPercent: number;
  /** Terminal cells per second (width × height × fps). */
  terminalThroughputCps: number;
  memoryRssMb: number;
  memoryHeapMb: number;
  /** RSS growth across the burst window. */
  continuousRenderCostMb: number;

  samples: {
    cleanCount: number;
    dirtyCount: number;
    updateCount: number;
    inputCount: number;
    scrollCount: number;
    burstFrames: number;
    burstMs: number;
    cellsPerFrame: number;
  };
}

/** Result written when a framework cannot even construct the app. */
export interface FailedRunResult {
  framework: FrameworkId;
  app: string;
  error: string;
}

export type RawResult = AppMetrics | FailedRunResult;

export interface FrameworkMeta {
  framework: FrameworkId;
  package: string;
  version: string;
  /** On-disk KiB of the framework package plus its native/platform packages. */
  bundleKb: number;
  /** Package@version entries summed into bundleKb. */
  bundlePackages: string[];
  runtime: string;
}

export interface RunManifest {
  generatedAt: string;
  runtime: string;
  runtimeVersion: string;
  os: string;
  arch: string;
  cpuModel: string;
  terminal: { width: number; height: number };
  frameworks: FrameworkMeta[];
}

export interface AppComparison {
  app: BenchAppDef;
  opentui: RawResult;
  bettertui: RawResult;
}

export interface ComparisonReport {
  manifest: RunManifest;
  results: AppComparison[];
}
