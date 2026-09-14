import type { CliRenderer, RawKeyEvent } from "@bettertui/core";
import { CliRenderEvents, Code, Markdown, RGBA, SyntaxStyle, Text } from "@bettertui/core";
import { useKeyboard, useRuntime } from "@bettertui/react";
import { type RefObject, useEffect, useRef, useState } from "react";
import { useCommonDemoKeys } from "../lib/useCommonDemoKeys";
import { HostBox, type HostInstance } from "../widgets";

const DEFAULT_INTERVAL_MS = 180;
const MIN_INTERVAL_MS = 60;
const MAX_INTERVAL_MS = 1000;
const INTERVAL_STEP_MS = 40;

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

// ── Demo controller ───────────────────────────────────────────────────────────

interface StreamingDemoUi {
  setFooterRows(rows: FooterLine[]): void;
}

/**
 * Imperative controller that mirrors the vanilla demo class: it streams the
 * scenario chunks chunk-by-chunk into a host box and pushes footer state back
 * to React.
 *
 * The engine cannot grow multi-line text on an existing node, so each flush
 * destroys the previous renderable and mounts a fresh one with the full
 * accumulated content (the imperative equivalent of keying by content).
 */
class StreamingDemoController {
  private readonly contentItems: Array<Text | Code | Markdown> = [];

  private currentKind: StreamKind = "markdown";
  private inlinePrefix = false;
  private autoAdvance = true;
  private intervalMs = DEFAULT_INTERVAL_MS;
  private destroyed = false;
  private stepping = false;
  private autoTimer: ReturnType<typeof setInterval> | null = null;
  private activeRun: ActiveRun | null = null;
  private nextRunId = 1;
  private lastStatus = "Ready. Press R to replay the current sample.";
  private pendingReplayReason: string | null = null;
  private wrote = false;

  constructor(
    private renderer: CliRenderer,
    private contentHost: RefObject<HostInstance | null>,
    private ui: StreamingDemoUi,
  ) {}

  private get currentScenario(): ScenarioDefinition {
    return SCENARIOS[this.currentKind];
  }

  /** Starts the demo: background, resize listener, footer, first replay. */
  start(): void {
    this.renderer.setBackgroundColor(PALETTE.background);
    this.renderer.on(CliRenderEvents.RESIZE, this.handleResize);

    this.refreshFooter();
    this.syncAutoTimer();
    this.requestReplay("Started markdown sample.");
  }

  /** Tears the demo down: timers, listeners, and all mounted content items. */
  destroy(): void {
    if (this.destroyed) {
      return;
    }

    this.destroyed = true;

    if (this.autoTimer) {
      clearInterval(this.autoTimer);
      this.autoTimer = null;
    }

    this.destroyActiveRun();

    this.renderer.off(CliRenderEvents.RESIZE, this.handleResize);
  }

  private refreshFooter(): void {
    if (this.destroyed) {
      return;
    }

    const scenario = this.currentScenario;
    const run = this.activeRun;
    const runState = !run
      ? "idle"
      : run.done
        ? `done ${run.chunkIndex}/${run.scenario.chunks.length}`
        : `chunk ${run.chunkIndex}/${run.scenario.chunks.length}`;
    const committedState =
      scenario.kind === "markdown"
        ? `${run?.committedBlocks ?? 0} blocks committed`
        : `${run?.committedRows ?? 0} rows committed`;

    this.ui.setFooterRows([
      footerRow(
        "mode",
        `${scenario.title} · start ${this.inlinePrefix ? "inline-prefix" : "newline"} · auto ${this.autoAdvance ? `${this.intervalMs}ms` : "off"} · ${runState}`,
        getScenarioAccent(this.currentKind),
      ),
      footerRow(
        "status",
        this.lastStatus,
        this.lastStatus.startsWith("Error:") ? PALETTE.error : PALETTE.status,
      ),
      footerRow("stats", `${run?.content.length ?? 0} bytes · ${committedState}`, PALETTE.detail),
      footerRow("about", scenario.description, PALETTE.detail),
      footerRow("scene", "1 text · 2 code · 3 markdown · i inline-prefix", PALETTE.hint),
      footerRow(
        "flow",
        "r replay · n next · a auto · [ slower · ] faster · resize -> r",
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
      void this.stepCurrentRun();
    }, this.intervalMs);
  }

  private destroyActiveRun(): void {
    if (!this.activeRun) {
      return;
    }

    this.activeRun.cancelled = true;
    this.activeRun = null;

    for (const item of this.contentItems) {
      try {
        item.destroy();
      } catch {
        // ignore teardown races
      }
    }
    this.contentItems.length = 0;
    this.wrote = false;
  }

  requestReplay(reason: string): void {
    this.pendingReplayReason = reason;
    this.destroyActiveRun();
    this.lastStatus = reason;
    this.refreshFooter();

    if (!this.stepping) {
      const nextReason = this.pendingReplayReason;
      this.pendingReplayReason = null;
      if (nextReason) {
        void this.replayCurrentScenario(nextReason);
      }
    }
  }

  private async replayCurrentScenario(reason: string): Promise<void> {
    if (this.destroyed) {
      return;
    }

    this.destroyActiveRun();
    this.lastStatus = reason;
    this.activeRun = this.createRun(this.currentScenario);
    this.refreshFooter();
    await this.stepCurrentRun();
  }

  private createRun(scenario: ScenarioDefinition): ActiveRun {
    if (this.wrote) {
      this.addSpacer();
    }

    if (this.inlinePrefix) {
      this.addInlinePrefix(scenario);
    }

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
          code: "",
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
    this.contentItems.push(renderable);
    this.wrote = true;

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

  private addSpacer(): void {
    const spacer = new Text(this.renderer, {
      id: `sfs-spacer-${this.nextRunId}`,
      width: "100%",
      height: 1,
      content: "",
    });
    const host = this.contentHost.current;
    if (host) {
      this.renderer.appendChild(host.nativeId, spacer.nodeId);
    }
    this.contentItems.push(spacer);
  }

  private addInlinePrefix(scenario: ScenarioDefinition): void {
    const prefix = new Text(this.renderer, {
      id: `sfs-prefix-${this.nextRunId}`,
      width: scenario.prefix.length,
      height: 1,
      content: scenario.prefix,
      fg: getScenarioAccent(scenario.kind),
    });
    const host = this.contentHost.current;
    if (host) {
      this.renderer.appendChild(host.nativeId, prefix.nodeId);
    }
    this.contentItems.push(prefix);
  }

  /** Destroys `previous` and mounts `next` at the end of the content host. */
  private replaceRenderable(run: ActiveRun, next: Text | Code | Markdown): void {
    const host = this.contentHost.current;
    const previous = run.renderable;
    try {
      previous.destroy();
    } catch {
      // ignore teardown races
    }
    const itemIndex = this.contentItems.indexOf(previous);
    if (itemIndex !== -1) {
      this.contentItems[itemIndex] = next;
    }
    if (host) {
      this.renderer.appendChild(host.nativeId, next.nodeId);
    }
    run.renderable = next;
  }

  async stepCurrentRun(): Promise<void> {
    if (this.destroyed || this.stepping) {
      return;
    }

    let run = this.activeRun;
    if (!run) {
      run = this.createRun(this.currentScenario);
      this.activeRun = run;
      this.lastStatus = `Started ${run.scenario.title} sample.`;
      this.refreshFooter();
    }

    if (run.done || run.cancelled) {
      return;
    }

    if (run.chunkIndex >= run.scenario.chunks.length) {
      run.done = true;
      this.lastStatus = `${run.scenario.title} sample finished. Press R to replay.`;
      this.refreshFooter();
      return;
    }

    this.stepping = true;

    const runId = run.id;
    const chunk = run.scenario.chunks[run.chunkIndex] ?? "";
    const isFinalChunk = run.chunkIndex === run.scenario.chunks.length - 1;
    run.chunkIndex += 1;
    run.content += chunk;

    try {
      await this.flushRun(run, isFinalChunk);

      if (run.cancelled || this.destroyed || this.activeRun?.id !== runId) {
        return;
      }

      if (isFinalChunk) {
        run.done = true;
        this.lastStatus = `${run.scenario.title} sample finished. Press R to replay.`;
      } else {
        this.lastStatus = `${run.scenario.title} chunk ${run.chunkIndex}/${run.scenario.chunks.length} committed.`;
      }
    } catch (error) {
      if (run.cancelled || this.destroyed) {
        return;
      }

      this.lastStatus = `Error: ${run.scenario.title} sample failed.`;
      console.error("split-footer-streaming-demo step failed", error);
      this.destroyActiveRun();
    } finally {
      this.stepping = false;
      this.refreshFooter();

      if (this.pendingReplayReason && !this.destroyed) {
        const reason = this.pendingReplayReason;
        this.pendingReplayReason = null;
        void this.replayCurrentScenario(reason);
      }
    }
  }

  private async flushRun(run: ActiveRun, done: boolean): Promise<void> {
    switch (run.scenario.kind) {
      case "text":
        await this.flushTextRun(run);
        return;
      case "code":
        await this.flushCodeRun(run);
        return;
      case "markdown":
        await this.flushMarkdownRun(run, done);
        return;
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
    // The streaming variant feeds the code setter, which renders numbered
    // lines, mirroring the vanilla example.
    this.replaceRenderable(
      run,
      new Code(this.renderer, {
        id: `sfs-stream-code-${run.id}`,
        code: run.content,
        filetype: "typescript",
        syntaxStyle: SURFACE_SYNTAX_STYLE,
        width: "100%",
        wrapMode: "char",
      }),
    );
    const targetRows = Math.max(1, (run.content.match(/\n/g) ?? []).length + 1);
    run.committedRows = Math.max(run.committedRows, targetRows);
  }

  private async flushMarkdownRun(run: ActiveRun, done: boolean): Promise<void> {
    // Construct with the raw content (same line count as the rendered form),
    // then run it through the markdown setter so the transformed text lands
    // on an already-sized node.
    const next = new Markdown(this.renderer, {
      id: `sfs-stream-markdown-${run.id}`,
      content: run.content,
      width: "100%",
    });
    next.markdown = run.content;
    this.replaceRenderable(run, next);

    const headings = (run.content.match(/^#{1,6}\s/gm) ?? []).length;
    const paragraphs = (run.content.match(/\n\n/g) ?? []).length + 1;
    const targetBlocks = headings + paragraphs;
    run.committedBlocks = done ? targetBlocks : Math.max(run.committedBlocks, targetBlocks - 1);
  }

  setScenario(kind: StreamKind): void {
    if (this.currentKind === kind) {
      this.requestReplay(`Replaying ${kind} sample.`);
      return;
    }

    this.currentKind = kind;
    this.requestReplay(`Switched to ${kind} sample.`);
  }

  replayCurrent(): void {
    this.requestReplay(`Replaying ${this.currentKind} sample.`);
  }

  toggleAutoAdvance(): void {
    this.autoAdvance = !this.autoAdvance;
    this.syncAutoTimer();

    if (this.autoAdvance && (!this.activeRun || this.activeRun.done)) {
      this.requestReplay(`Auto advance enabled at ${this.intervalMs}ms.`);
      return;
    }

    this.lastStatus = this.autoAdvance
      ? `Auto advance enabled at ${this.intervalMs}ms.`
      : "Auto advance disabled.";
    this.refreshFooter();
  }

  toggleInlinePrefix(): void {
    this.inlinePrefix = !this.inlinePrefix;
    this.requestReplay(
      this.inlinePrefix ? "Inline-prefix mode enabled." : "New-line mode enabled.",
    );
  }

  adjustInterval(deltaMs: number): void {
    const next = Math.min(Math.max(this.intervalMs + deltaMs, MIN_INTERVAL_MS), MAX_INTERVAL_MS);
    if (next === this.intervalMs) {
      this.lastStatus = "Interval already at the limit.";
      this.refreshFooter();
      return;
    }

    this.intervalMs = next;
    this.syncAutoTimer();
    this.lastStatus = `Auto advance interval ${next}ms.`;
    this.refreshFooter();
  }

  private handleResize = (): void => {
    if (this.destroyed) {
      return;
    }

    this.lastStatus = "Renderer resized. Press R to replay at the new width.";
    this.destroyActiveRun();
    this.refreshFooter();
  };
}

/**
 * React port of the vanilla `splitFooterStreaming.example.ts` — a focused
 * split-footer surface demo that streams text, code, and markdown samples
 * chunk-by-chunk with live status rows in the footer.
 *
 * Keys: 1/2/3 switch scenario, R replays, N steps one chunk, A toggles
 * auto-stepping, I toggles inline prefixes, [ and ] adjust the interval.
 */
export function SplitFooterStreamingExample() {
  const renderer = useRuntime();
  const contentHostRef = useRef<HostInstance | null>(null);
  const demoRef = useRef<StreamingDemoController | null>(null);
  const [footerRows, setFooterRows] = useState<FooterLine[]>([]);
  useCommonDemoKeys();

  useKeyboard((key: RawKeyEvent) => {
    const demo = demoRef.current;
    if (!demo) {
      return;
    }
    if (key.ctrl || key.meta || key.alt) {
      return;
    }

    switch (key.name) {
      case "1":
        key.preventDefault();
        demo.setScenario("text");
        return;
      case "2":
        key.preventDefault();
        demo.setScenario("code");
        return;
      case "3":
        key.preventDefault();
        demo.setScenario("markdown");
        return;
      case "r":
        key.preventDefault();
        demo.replayCurrent();
        return;
      case "n":
        key.preventDefault();
        void demo.stepCurrentRun();
        return;
      case "a":
        key.preventDefault();
        demo.toggleAutoAdvance();
        return;
      case "i":
        key.preventDefault();
        demo.toggleInlinePrefix();
        return;
      case "[":
        key.preventDefault();
        demo.adjustInterval(INTERVAL_STEP_MS);
        return;
      case "]":
        key.preventDefault();
        demo.adjustInterval(-INTERVAL_STEP_MS);
        return;
      default:
        return;
    }
  });

  useEffect(() => {
    const demo = new StreamingDemoController(renderer, contentHostRef, {
      setFooterRows,
    });
    demoRef.current = demo;
    demo.start();
    return () => {
      demoRef.current = null;
      demo.destroy();
    };
  }, [renderer]);

  return (
    <box
      flexDirection="column"
      width="100%"
      height="100%"
      border={["top"]}
      borderStyle="single"
      borderColor={PALETTE.border}
      backgroundColor={PALETTE.panel}
      paddingTop={1}
      paddingLeft={1}
      paddingRight={1}
    >
      <text width="100%" height={1} fg={PALETTE.title}>
        Split Footer Surface Streaming Demo
      </text>

      <HostBox
        hostRef={contentHostRef}
        width="100%"
        flexGrow={1}
        flexDirection="column"
        overflow="hidden"
        paddingTop={1}
      />

      <FooterBlock rows={footerRows} />
    </box>
  );
}

export default SplitFooterStreamingExample;
