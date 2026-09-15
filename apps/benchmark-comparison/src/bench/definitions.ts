import type { BenchAppDef } from "./bench.types";

export const TERMINAL_WIDTH = 120;
export const TERMINAL_HEIGHT = 40;

/** `BENCH_QUICK=1` halves every sample count for fast pipeline smoke runs. */
const QUICK = process.env.BENCH_QUICK === "1";

export const WARMUP_FRAMES = QUICK ? 10 : 20;
export const CLEAN_RENDER_FRAMES = QUICK ? 30 : 60;
export const DIRTY_FRAME_SAMPLES = QUICK ? 30 : 60;
export const UPDATE_SAMPLES = QUICK ? 30 : 60;
export const INPUT_SAMPLES = QUICK ? 30 : 60;
export const SCROLL_SAMPLES = QUICK ? 20 : 40;
export const BURST_DURATION_MS = QUICK ? 1000 : 2000;
export const SMOOTHNESS_BUDGET_MS = 1000 / 60;

export const BENCH_APPS: BenchAppDef[] = [
  { id: "hello-world", label: "Hello World", description: "Single text node" },
  {
    id: "counter",
    label: "Counter",
    description: "State + re-render on key",
    supportsInput: true,
  },
  {
    id: "large-list",
    label: "Large List",
    description: "10k text rows in one column",
    scale: 10000,
  },
  {
    id: "large-table",
    label: "Large Table",
    description: "1k rows x 20 columns of text cells",
    scale: 20000,
  },
  {
    id: "large-tree",
    label: "Large Tree",
    description: "5.1k nodes: 8-level binary box tree with text leaves",
    scale: 5119,
  },
  {
    id: "dashboard",
    label: "Dashboard",
    description: "Mixed bordered panels, stats, input",
    supportsInput: true,
  },
  {
    id: "markdown-viewer",
    label: "Markdown Viewer",
    description: "600 lines of styled text",
  },
  {
    id: "animation",
    label: "Animation",
    description: "Text + box size changes every frame",
  },
  {
    id: "scrolling",
    label: "Terminal Scroll",
    description: "2k rows viewport scroll stress",
    scale: 2000,
    supportsScroll: true,
  },
  {
    id: "stress-test",
    label: "Stress Test",
    description: "50k text nodes",
    scale: 50000,
  },
];
