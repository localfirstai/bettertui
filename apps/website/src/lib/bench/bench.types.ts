export type FrameworkId = "opentui" | "bettertui";

export interface BenchAppDef {
  id: string;
  label: string;
  description: string;
  scale?: number;
  supportsInput?: boolean;
  supportsScroll?: boolean;
}

export interface AppMetrics {
  framework: FrameworkId;
  app: string;
  nodeCount: number;
  importMs: number;
  startupMs: number;
  renderMs: number;
  renderP95Ms: number;
  frameGenerateMs: number;
  frameP95Ms: number;
  updateLatencyMs: number;
  updateP95Ms: number;
  inputLatencyMs: number | null;
  scrollLatencyMs: number | null;
  fps: number;
  animationSmoothness: number;
  cpuPercent: number;
  terminalThroughputCps: number;
  memoryRssMb: number;
  memoryHeapMb: number;
  memoryRssPeakMb?: number;
  continuousRenderCostMb: number;

  /** Full distribution of the three timing phases (v2 harness). */
  stats?: {
    clean: PhaseStats;
    dirty: PhaseStats;
    update: PhaseStats;
  };
  /** Cross-run stability, present when the data was produced with --runs > 1. */
  stability?: {
    runs: number;
    failedRuns: number;
    frameCvPercent: number;
    fpsCvPercent: number;
    rssCvPercent: number;
  };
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
  bundleKb: number;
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
  loadavg?: number[];
  terminal: { width: number; height: number };
  runsPlanned?: number;
  frameworks: FrameworkMeta[];
}

/** Distribution shape of one timing phase. */
export interface PhaseStats {
  samples: number;
  meanMs: number;
  medianMs: number;
  p95Ms: number;
  stddevMs: number;
  cvPercent: number;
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
