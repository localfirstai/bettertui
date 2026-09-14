import type { CliRenderer, FrameBufferLike, RawKeyEvent } from "@bettertui/core";
import {
  CliRenderEvents,
  Code,
  FrameBuffer,
  Markdown,
  RGBA,
  SyntaxStyle,
  Text,
} from "@bettertui/core";
import { useKeyboard, useRuntime } from "@bettertui/react";
import { type RefObject, useEffect, useRef, useState } from "react";
import { useCommonDemoKeys } from "../lib/useCommonDemoKeys";
import { HostBox, type HostInstance } from "../widgets";

const FOOTER_HEIGHT = 10;
const DEFAULT_INTERVAL_MS = 180;
const MIN_INTERVAL_MS = 60;
const MAX_INTERVAL_MS = 1000;
const INTERVAL_STEP_MS = 40;
const IMG_WIDTH_RATIO = 0.36;
/** Lines consumed by title + stats + inter-row gaps. */
const UI_OVERHEAD_LINES = 7;

type StreamKind = "text" | "code" | "markdown";

interface ScenarioDefinition {
  kind: StreamKind;
  title: string;
  description: string;
  prefix: string;
  chunks: string[];
}

interface ActiveRun {
  id: number;
  scenario: ScenarioDefinition;
  renderable: Text | Code | Markdown;
  content: string;
  chunkIndex: number;
  committedRows: number;
  committedBlocks: number;
  cancelled: boolean;
  done: boolean;
}

const PALETTE = {
  background: "#0B1220",
  panel: "#101A2D",
  border: "#3B5B82",
  title: "#F4F8FF",
  status: "#D7E5FA",
  detail: "#A8C0E4",
  hint: "#8BA6CD",
  textAccent: "#66D9EF",
  codeAccent: "#FFD580",
  markdownAccent: "#C7A6FF",
  error: "#FF9B9B",
} as const;

const SURFACE_SYNTAX_STYLE = SyntaxStyle.fromStyles({
  default: { fg: RGBA.fromInts(230, 237, 243, 255) },
  keyword: { fg: RGBA.fromInts(255, 123, 114, 255), bold: true },
  string: { fg: RGBA.fromInts(165, 214, 255, 255) },
  comment: { fg: RGBA.fromInts(139, 148, 158, 255), italic: true },
  number: { fg: RGBA.fromInts(121, 192, 255, 255) },
  function: { fg: RGBA.fromInts(210, 168, 255, 255) },
  type: { fg: RGBA.fromInts(255, 166, 87, 255) },
  variable: { fg: RGBA.fromInts(230, 237, 243, 255) },
  property: { fg: RGBA.fromInts(121, 192, 255, 255) },
  "markup.heading": { fg: RGBA.fromInts(88, 166, 255, 255), bold: true },
  "markup.heading.1": { fg: RGBA.fromInts(0, 255, 136, 255), bold: true },
  "markup.strong": { fg: RGBA.fromInts(244, 248, 255, 255), bold: true },
  "markup.italic": { fg: RGBA.fromInts(200, 210, 220, 255), italic: true },
  "markup.list": { fg: RGBA.fromInts(121, 192, 255, 255) },
  "markup.raw": { fg: RGBA.fromInts(255, 213, 128, 255) },
  "markup.link": { fg: RGBA.fromInts(88, 166, 255, 255) },
  "markup.link.label": { fg: RGBA.fromInts(88, 166, 255, 255) },
  "markup.link.url": { fg: RGBA.fromInts(88, 166, 255, 255) },
  conceal: { fg: RGBA.fromInts(98, 114, 130, 255) },
});

const SCENARIOS: Record<StreamKind, ScenarioDefinition> = {
  text: {
    kind: "text",
    title: "text",
    prefix: "text> ",
    description: "Chunks cut through words, spaces, newlines, long tokens, and repeated padding.",
    chunks: [
      "Text chunks can la",
      "nd mid-word, mid-space, o",
      "r mid-newline. LongTokenWithoutNatural",
      "Breaks_1234567890_keeps_growing while previous wrap decisions stay under pressure.\n\n",
      "Bullets can start before their content arrives:\n- first item keep",
      "s expanding after later chunks\n- second item includes emoji 🚀 and CJK 漢",
      "字 across chunk boundaries\n\nIndented columns: alpha    be",
      "ta    gamma\nTrailing text lands in small fragments to expose unstable row endings.\n",
    ],
  },
  code: {
    kind: "code",
    title: "code",
    prefix: "code> ",
    description: "Chunks cut through keywords, identifiers, comments, strings, and punctuation.",
    chunks: [
      "export as",
      "ync function buildSurfaceRepo",
      "rt<TRecord extends Record<string, string>>(chunks: string[]) {\n",
      '  const longIdentifier = "LongTokenWithoutNatural',
      'Breaks_1234567890"\n',
      "  /* block comments can also arrive in pie",
      "ces while highlighting is still pending */\n",
      "  return chunks\n    .map((chunk, index) => `${index}:${chunk.trim()}-${longId",
      'entifier}`)\n    .join("\\n")\n}\n',
    ],
  },
  markdown: {
    kind: "markdown",
    title: "markdown",
    prefix: "md> ",
    description: "Chunks cut through headings, emphasis, table rows, blockquotes, and fenced code.",
    chunks: [
      "# Split Footer Ma",
      "rkdown Edge Cases\n\nParag",
      "raph with **bo",
      "ld**, `inline c",
      "ode`, emoji 🚀, CJK 漢",
      "字, and a [li",
      "nk](https://example.com/very/long/path) that arrives in pieces.\n\n",
      "| Key | Statu",
      "s | Notes |\n| --- | --- | --- |\n| text | partial | inline `LongTokenWithoutNatural",
      "Breaks_1234567890` grows |\n| code | async | escaped pipe A\\|B stays in one cell |\n",
      "| markdown | streaming | delimiter row and data rows arrived separately |\n\n| 甲 | 乙 | 丙 |\n| --- | --- | --- |\n| 漢 | 字 | 表 |\n",
      "| 流 | 式 | 測 |\n| 邊 | 界 | 行 |\n\n| 😀 | 🚀 | 🧪 |\n| --- | --- | --- |\n| 🎯 | ✨ | 📦 |\n",
      "| 🌊 | 🔥 | 🪄 |\n\n> Quote starts here and the rest of the block arrives",
      ' in the next chunk. Unicode repeats: 🚀 漢字.\n\n```ts\nconst rows = ["text", "code", "markdown"]\n',
      ".map((kind, index) => `${index}:${kind}`)\n```\n\n- list item opened",
      " in one chunk\n- second item closes the sample\n",
    ],
  },
};

function getScenarioAccent(kind: StreamKind): string {
  switch (kind) {
    case "text":
      return PALETTE.textAccent;
    case "code":
      return PALETTE.codeAccent;
    case "markdown":
      return PALETTE.markdownAccent;
  }
}

// ── Plasma image helpers ──────────────────────────────────────────────────────

function hslToRgba(h: number, s: number, l: number): RGBA {
  const hue = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hue < 60) {
    r = c;
    g = x;
  } else if (hue < 120) {
    r = x;
    g = c;
  } else if (hue < 180) {
    g = c;
    b = x;
  } else if (hue < 240) {
    g = x;
    b = c;
  } else if (hue < 300) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }
  return RGBA.fromInts(
    Math.round((r + m) * 255),
    Math.round((g + m) * 255),
    Math.round((b + m) * 255),
    255,
  );
}

function plasmaPixel(
  px: number,
  py: number,
  W: number,
  H: number,
  t: number,
  baseHue: number,
): RGBA {
  const nx = (px / W) * 2 * Math.PI;
  const ny = (py / H) * 2 * Math.PI;
  const v =
    Math.sin(nx * 2 + t) +
    Math.sin(ny * 3 + t * 0.7) +
    Math.sin((nx + ny) * 1.5 + t * 1.2) +
    Math.sin(Math.sqrt((nx - Math.PI) ** 2 + (ny - Math.PI) ** 2) * 2 - t * 1.5);
  const norm = v / 4 + 0.5;
  const hue = (baseHue + norm * 55) % 360;
  return hslToRgba(hue, 0.82, 0.22 + norm * 0.45);
}

/** Renders a half-block plasma frame into `buffer` with a streaming progress bar. */
function drawPlasmaFrame(
  buffer: FrameBufferLike,
  t: number,
  kind: StreamKind,
  progress: number,
): void {
  const W = buffer.width;
  const CH = buffer.height;
  const PH = CH * 2;
  const baseHue = kind === "text" ? 185 : kind === "code" ? 38 : 270;

  for (let cy = 0; cy < CH; cy++) {
    for (let cx = 0; cx < W; cx++) {
      // Half-block: ▄ uses fg for the lower pixel, bg for the upper pixel.
      const bg = plasmaPixel(cx, cy * 2, W, PH, t, baseHue);
      const fg = plasmaPixel(cx, cy * 2 + 1, W, PH, t, baseHue);
      buffer.setCell(cx, cy, "▄", fg, bg);
    }
  }

  // Progress bar at the very bottom row (overwrite with solid blocks).
  if (CH > 1) {
    const barW = Math.round(W * Math.min(1, Math.max(0, progress)));
    const filledFg = RGBA.fromInts(255, 255, 255, 255);
    const emptyFg = RGBA.fromInts(60, 70, 90, 255);
    const barBg = RGBA.fromInts(15, 20, 35, 255);
    for (let x = 0; x < W; x++) {
      buffer.setCell(x, CH - 1, x < barW ? "█" : "▁", x < barW ? filledFg : emptyFg, barBg);
    }
  }
}

// ── Footer rendering ──────────────────────────────────────────────────────────

interface FooterSegment {
  text: string;
  color: string;
  bold?: boolean;
}

type FooterLine = FooterSegment[];

function footerRow(label: string, value: string, valueColor: string): FooterLine {
  return [
    {
      text: label.toUpperCase().padEnd(6, " "),
      color: PALETTE.hint,
      bold: true,
    },
    { text: ":", color: PALETTE.border },
    { text: ` ${value}`, color: valueColor },
  ];
}

/**
 * Renders the footer status rows. Each row is keyed by its label and each
 * segment by its content so text nodes are recreated when values change
 * (the engine cannot grow multi-line text set on an existing node).
 */
function FooterBlock({ rows }: { rows: FooterLine[] }) {
  return (
    <box flexDirection="column" width="100%" flexShrink={0}>
      {rows.map((row) => (
        <box key={row[0].text} flexDirection="row" width="100%" height={1}>
          {row.map((segment, index) => (
            <text key={`${index}:${segment.text}`} bold={segment.bold} fg={segment.color}>
              {segment.text}
            </text>
          ))}
        </box>
      ))}
    </box>
  );
}

// ── Image panel dimensions ────────────────────────────────────────────────────

interface ImageDims {
  imgW: number;
  imgH: number;
}

function computeImageDims(renderer: CliRenderer): ImageDims {
  const W = renderer.terminalWidth;
  const H = renderer.terminalHeight - FOOTER_HEIGHT;
  return {
    imgW: Math.max(12, Math.floor(W * IMG_WIDTH_RATIO)),
    imgH: Math.max(4, H - UI_OVERHEAD_LINES),
  };
}

// ── Demo controller ───────────────────────────────────────────────────────────

interface PlasmaDemoUi {
  setFooterRows(rows: FooterLine[]): void;
  setImageDims(dims: ImageDims): void;
}

/**
 * Imperative controller that mirrors the vanilla demo class: it streams the
 * scenario chunks into a host box, animates the plasma FrameBuffer via a
 * renderer frame callback, and pushes footer/dimension state back to React.
 *
 * The engine cannot grow multi-line text on an existing node, so each flush
 * destroys the previous renderable and mounts a fresh one with the full
 * accumulated content (the imperative equivalent of keying by content).
 */
class PlasmaDemoController {
  private currentKind: StreamKind = "markdown";
  private inlinePrefix = false;
  private autoAdvance = true;
  private intervalMs = DEFAULT_INTERVAL_MS;
  private destroyed = false;
  private stepping = false;
  private autoTimer: ReturnType<typeof setInterval> | null = null;
  private activeRun: ActiveRun | null = null;
  private nextRunId = 1;
  // biome-ignore lint/correctness/noUnusedPrivateClassMembers: mirrors the vanilla controller's status log
  private lastStatus = "Ready. Press R to replay the current sample.";
  private pendingReplayReason: string | null = null;
  private animTime = 0;
  private imagePanel: FrameBuffer | null = null;
  private frameCb: ((dt: number) => void) | null = null;

  constructor(
    private renderer: CliRenderer,
    private contentHost: RefObject<HostInstance | null>,
    private imageHost: RefObject<HostInstance | null>,
    private ui: PlasmaDemoUi,
  ) {}

  private get currentScenario(): ScenarioDefinition {
    return SCENARIOS[this.currentKind];
  }

  /** Starts the demo: background, frame callback, listeners, footer, replay. */
  start(): void {
    this.renderer.setBackgroundColor(PALETTE.background);

    this.frameCb = (dt: number) => {
      if (this.imagePanel && !this.imagePanel.isDestroyed) {
        this.imagePanel.draw(dt);
      }
    };
    this.renderer.setFrameCallback(this.frameCb);
    this.renderer.on(CliRenderEvents.RESIZE, this.handleResize);

    this.refreshFooter();
    this.syncAutoTimer();
    this.requestReplay("Started markdown sample.");
  }

  /** Tears the demo down: timers, listeners, frame callback, active run. */
  destroy(): void {
    if (this.destroyed) {
      return;
    }
    this.destroyed = true;

    this.destroyActiveRun();

    if (this.autoTimer) {
      clearInterval(this.autoTimer);
      this.autoTimer = null;
    }

    if (this.frameCb) {
      this.renderer.removeFrameCallback(this.frameCb);
      this.frameCb = null;
    }

    this.unmountImagePanel();

    this.renderer.off(CliRenderEvents.RESIZE, this.handleResize);
  }

  /** Mounts the plasma FrameBuffer under the image host box. */
  mountImagePanel(dims: ImageDims): void {
    this.unmountImagePanel();
    const host = this.imageHost.current;
    if (!host) {
      return;
    }
    const panelW = Math.max(1, dims.imgW - 2); // subtract left border + padding
    this.imagePanel = new FrameBuffer(this.renderer, {
      id: `sfs-image-panel-${Date.now()}`,
      width: panelW,
      height: dims.imgH,
      drawFn: (buffer, dt) => {
        this.animTime += dt / 1000;
        const run = this.activeRun;
        const progress = run ? run.chunkIndex / this.currentScenario.chunks.length : 0;
        drawPlasmaFrame(buffer, this.animTime, this.currentKind, progress);
      },
    });
    this.renderer.appendChild(host.nativeId, this.imagePanel.nodeId);
  }

  /** Destroys the mounted plasma FrameBuffer, if any. */
  unmountImagePanel(): void {
    if (this.imagePanel && !this.imagePanel.isDestroyed) {
      try {
        this.imagePanel.destroy();
      } catch {
        // ignore teardown races
      }
    }
    this.imagePanel = null;
  }

  private refreshFooter(): void {
    if (this.destroyed) {
      return;
    }

    const scenario = this.currentScenario;
    const run = this.activeRun;
    const runState = run
      ? `${run.done ? "done" : run.chunkIndex === 0 ? "starting" : "streaming"} ${run.chunkIndex}/${scenario.chunks.length}`
      : "idle";
    const committedState = run
      ? scenario.kind === "markdown"
        ? `${run.committedBlocks} blocks`
        : `${run.committedRows} rows`
      : "—";

    this.ui.setFooterRows([
      footerRow("mode", scenario.title, getScenarioAccent(scenario.kind)),
      footerRow("auto", this.autoAdvance ? `${this.intervalMs}ms` : "paused", PALETTE.status),
      footerRow("run", runState, PALETTE.detail),
      footerRow("commit", committedState, PALETTE.detail),
      footerRow(
        "keys",
        "T=text | C=code | M=md | R=replay | A=auto | P=prefix | ±=speed | ESC=exit",
        PALETTE.hint,
      ),
    ]);
  }

  private syncAutoTimer(): void {
    if (this.autoTimer) {
      clearInterval(this.autoTimer);
      this.autoTimer = null;
    }
    if (!this.autoAdvance || this.destroyed) {
      return;
    }
    this.autoTimer = setInterval(() => {
      if (!this.stepping) {
        void this.stepCurrentRun();
      }
    }, this.intervalMs);
  }

  private destroyActiveRun(): void {
    if (!this.activeRun) {
      return;
    }
    this.activeRun.cancelled = true;
    try {
      this.activeRun.renderable.destroy();
    } catch {
      // ignore teardown races
    }
    this.activeRun = null;
  }

  requestReplay(reason: string): void {
    if (this.pendingReplayReason) {
      this.pendingReplayReason = reason;
      return;
    }
    this.pendingReplayReason = reason;
    setTimeout(() => {
      const nextReason = this.pendingReplayReason ?? "Replay";
      this.pendingReplayReason = null;
      void this.replayCurrentScenario(nextReason);
    }, 0);
  }

  private async replayCurrentScenario(reason: string): Promise<void> {
    if (this.destroyed) {
      return;
    }
    this.lastStatus = reason;
    this.destroyActiveRun();
    this.activeRun = this.createRun(this.currentScenario);
    this.refreshFooter();
    await this.stepCurrentRun();
  }

  private createRun(scenario: ScenarioDefinition): ActiveRun {
    let renderable: Text | Code | Markdown;
    switch (scenario.kind) {
      case "text":
        renderable = new Text(this.renderer, {
          id: `sfs-stream-text-${this.nextRunId}`,
          content: "",
          width: "100%",
          wrapMode: "char",
          fg: PALETTE.title,
        });
        break;
      case "code":
        renderable = new Code(this.renderer, {
          id: `sfs-stream-code-${this.nextRunId}`,
          content: "",
          filetype: "typescript",
          syntaxStyle: SURFACE_SYNTAX_STYLE,
          width: "100%",
          wrapMode: "char",
        });
        break;
      case "markdown":
        renderable = new Markdown(this.renderer, {
          id: `sfs-stream-markdown-${this.nextRunId}`,
          content: "",
          width: "100%",
        });
        break;
    }

    const host = this.contentHost.current;
    if (host) {
      this.renderer.appendChild(host.nativeId, renderable.nodeId);
    }

    return {
      id: this.nextRunId++,
      scenario,
      renderable,
      content: "",
      chunkIndex: 0,
      committedRows: 0,
      committedBlocks: 0,
      cancelled: false,
      done: false,
    };
  }

  private replaceRenderable(run: ActiveRun, next: Text | Code | Markdown): void {
    const host = this.contentHost.current;
    const previous = run.renderable;
    try {
      previous.destroy();
    } catch {
      // ignore teardown races
    }
    if (host) {
      this.renderer.appendChild(host.nativeId, next.nodeId);
    }
    run.renderable = next;
  }

  private async stepCurrentRun(): Promise<void> {
    if (this.destroyed) {
      return;
    }

    const run = this.activeRun;
    if (!run || run.cancelled || run.done) {
      return;
    }

    this.stepping = true;
    const runId = run.id;
    const chunk = run.scenario.chunks[run.chunkIndex];
    const isFinalChunk = run.chunkIndex + 1 >= run.scenario.chunks.length;

    run.content += chunk;
    run.chunkIndex += 1;
    run.done = isFinalChunk;

    try {
      await this.flushRun(run);
    } catch (error) {
      this.lastStatus = error instanceof Error ? error.message : String(error);
    }

    if (this.destroyed || !this.activeRun || this.activeRun.id !== runId) {
      this.stepping = false;
      return;
    }

    if (isFinalChunk) {
      this.lastStatus = `Finished ${run.scenario.title} sample. Press R to replay or T/C/M to switch.`;
    }

    this.refreshFooter();
    this.stepping = false;

    if (isFinalChunk && this.autoAdvance) {
      const kinds: StreamKind[] = ["text", "code", "markdown"];
      const currentIndex = kinds.indexOf(this.currentKind);
      const nextIndex = (currentIndex + 1) % kinds.length;
      if (nextIndex !== currentIndex) {
        this.currentKind = kinds[nextIndex];
        this.requestReplay(`Auto-play: ${SCENARIOS[this.currentKind].title}`);
      }
    }
  }

  private async flushRun(run: ActiveRun): Promise<void> {
    switch (run.scenario.kind) {
      case "text":
        await this.flushTextRun(run);
        break;
      case "code":
        await this.flushCodeRun(run);
        break;
      case "markdown":
        await this.flushMarkdownRun(run);
        break;
    }
  }

  private async flushTextRun(run: ActiveRun): Promise<void> {
    this.replaceRenderable(
      run,
      new Text(this.renderer, {
        id: `sfs-stream-text-${run.id}`,
        content: run.content,
        width: "100%",
        wrapMode: "char",
        fg: PALETTE.title,
      }),
    );
    const targetRows = Math.max(1, Math.ceil(run.content.length / 80));
    run.committedRows = Math.max(run.committedRows, targetRows);
  }

  private async flushCodeRun(run: ActiveRun): Promise<void> {
    // The plasma variant renders raw code text through the content setter
    // (no line numbers), mirroring the vanilla example.
    this.replaceRenderable(
      run,
      new Code(this.renderer, {
        id: `sfs-stream-code-${run.id}`,
        content: run.content,
        filetype: "typescript",
        syntaxStyle: SURFACE_SYNTAX_STYLE,
        width: "100%",
        wrapMode: "char",
      }),
    );
    const targetRows = Math.max(1, (run.content.match(/\n/g) || []).length + 1);
    run.committedRows = Math.max(run.committedRows, targetRows);
  }

  private async flushMarkdownRun(run: ActiveRun): Promise<void> {
    // The plasma variant renders raw markdown through the content setter,
    // mirroring the vanilla example.
    this.replaceRenderable(
      run,
      new Markdown(this.renderer, {
        id: `sfs-stream-markdown-${run.id}`,
        content: run.content,
        width: "100%",
      }),
    );
    const md = run.content.trim();
    const targetBlockCount = Math.max(1, (md.match(/^#{1,6}\s/gm) || []).length);
    const firstState = performance.now();
    const lastState = await new Promise<number>((resolve) => {
      setTimeout(() => resolve(performance.now()), 0);
    });
    const nextState = Math.max(run.chunkIndex, targetBlockCount);
    const endRow = Math.min(nextState, run.scenario.chunks.length);
    if (endRow > run.committedBlocks) {
      run.committedBlocks = endRow;
    }
    const duration = lastState - firstState;
    if (duration > 50) {
      console.log(`[perf] ${duration.toFixed(2)}ms markdown render`);
    }
  }

  setScenario(kind: StreamKind): void {
    if (this.currentKind === kind) {
      this.requestReplay("Replaying same sample.");
      return;
    }
    this.currentKind = kind;
    this.requestReplay(`Switched to ${SCENARIOS[kind].title} sample.`);
  }

  toggleAutoAdvance(): void {
    this.autoAdvance = !this.autoAdvance;
    this.syncAutoTimer();
    const status = this.autoAdvance ? "ON" : "paused";
    this.lastStatus = `Auto-advance: ${status}`;
    this.refreshFooter();
  }

  toggleInlinePrefix(): void {
    this.inlinePrefix = !this.inlinePrefix;
    this.lastStatus = `Inline prefix: ${this.inlinePrefix ? "ON" : "OFF"}`;
    this.refreshFooter();
  }

  adjustInterval(delta: number): void {
    const next = Math.min(MAX_INTERVAL_MS, Math.max(MIN_INTERVAL_MS, this.intervalMs + delta));
    if (next !== this.intervalMs) {
      this.intervalMs = next;
      this.syncAutoTimer();
      this.lastStatus = `Interval: ${this.intervalMs}ms`;
      this.refreshFooter();
    }
  }

  private handleResize = (): void => {
    this.ui.setImageDims(computeImageDims(this.renderer));
    this.refreshFooter();
  };
}

/**
 * React port of the vanilla `splitFooterPlasmaImage.example.ts` — a
 * split-footer streaming demo (text/code/markdown scenarios) beside a live
 * half-block plasma image that shifts hue with the active scenario.
 *
 * Keys: T/C/M switch scenario, R replays, A toggles auto-advance, P toggles
 * the prefix flag, +/- adjust speed. Escape returns to the launcher menu
 * (which unmounts this example and runs its cleanup).
 */
export function SplitFooterPlasmaImageExample() {
  const renderer = useRuntime();
  const contentHostRef = useRef<HostInstance | null>(null);
  const imageHostRef = useRef<HostInstance | null>(null);
  const demoRef = useRef<PlasmaDemoController | null>(null);
  const [imageDims, setImageDims] = useState<ImageDims>(() => computeImageDims(renderer));
  const [footerRows, setFooterRows] = useState<FooterLine[]>([]);
  useCommonDemoKeys();

  useKeyboard((key: RawKeyEvent) => {
    const demo = demoRef.current;
    if (!demo) {
      return;
    }
    if (key.name === "r" || key.name === "R") {
      key.preventDefault();
      demo.requestReplay("Manual replay");
      return;
    }
    if (key.name === "t" || key.name === "T") {
      key.preventDefault();
      demo.setScenario("text");
      return;
    }
    if (key.name === "c" || key.name === "C") {
      key.preventDefault();
      demo.setScenario("code");
      return;
    }
    if (key.name === "m" || key.name === "M") {
      key.preventDefault();
      demo.setScenario("markdown");
      return;
    }
    if (key.name === "a" || key.name === "A") {
      key.preventDefault();
      demo.toggleAutoAdvance();
      return;
    }
    if (key.name === "p" || key.name === "P") {
      key.preventDefault();
      demo.toggleInlinePrefix();
      return;
    }
    if (key.name === "=" || key.name === "+") {
      key.preventDefault();
      demo.adjustInterval(-INTERVAL_STEP_MS);
      return;
    }
    if (key.name === "-" || key.name === "_") {
      key.preventDefault();
      demo.adjustInterval(INTERVAL_STEP_MS);
      return;
    }
  });

  useEffect(() => {
    const demo = new PlasmaDemoController(renderer, contentHostRef, imageHostRef, {
      setFooterRows,
      setImageDims,
    });
    demoRef.current = demo;
    demo.start();
    return () => {
      demoRef.current = null;
      demo.destroy();
    };
  }, [renderer]);

  useEffect(() => {
    const demo = demoRef.current;
    if (!demo) {
      return;
    }
    demo.mountImagePanel(imageDims);
    return () => demo.unmountImagePanel();
  }, [imageDims]);

  return (
    <box
      flexDirection="column"
      width="100%"
      height="100%"
      backgroundColor={PALETTE.panel}
      paddingTop={1}
      paddingLeft={1}
      paddingRight={1}
    >
      <text width="100%" height={1} fg={PALETTE.title}>
        {"▌ Split Footer Streaming  ·  Live Plasma Image"}
      </text>

      <box width="100%" flexGrow={1} flexDirection="row" gap={1} overflow="hidden">
        <HostBox
          hostRef={contentHostRef}
          flexGrow={1}
          flexDirection="column"
          overflow="hidden"
          paddingTop={1}
        />
        <HostBox
          hostRef={imageHostRef}
          width={imageDims.imgW}
          flexDirection="column"
          border={["left"]}
          borderStyle="single"
          borderColor={PALETTE.border}
          paddingLeft={1}
        />
      </box>

      <FooterBlock rows={footerRows} />
    </box>
  );
}

export default SplitFooterPlasmaImageExample;
