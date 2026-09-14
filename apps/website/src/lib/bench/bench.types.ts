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
