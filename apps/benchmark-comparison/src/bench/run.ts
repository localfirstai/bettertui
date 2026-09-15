import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type {
  AppMetrics,
  BenchAppDef,
  FailedRunResult,
  FrameworkId,
  RawResult,
} from "./bench.types";
import { BENCH_APPS, TERMINAL_HEIGHT, TERMINAL_WIDTH } from "./definitions";
import { type MeasurementTarget, measureApp } from "./harness";

const APP_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

function fail(message: string): never {
  process.stderr.write(`[run] ${message}\n`);
  process.exit(1);
}

function assertMeasurementCapabilities(app: BenchAppDef, target: MeasurementTarget): void {
  if (target.handle.supportsInput !== Boolean(app.supportsInput)) {
    throw new Error(`${app.id} input capability does not match its benchmark definition`);
  }
  if (target.handle.supportsScroll !== Boolean(app.supportsScroll)) {
    throw new Error(`${app.id} scroll capability does not match its benchmark definition`);
  }
}

async function main(): Promise<void> {
  const framework = process.argv[2] as FrameworkId;
  const appId = process.argv[3];
  if (framework !== "opentui" && framework !== "bettertui") {
    fail(`usage: bun run src/bench/run.ts <opentui|bettertui> <appId>`);
  }
  const appDef = BENCH_APPS.find((a) => a.id === appId);
  if (!appDef) fail(`unknown app: ${appId}`);

  // Phase 1: module load in this fresh process.
  const importStart = performance.now();
  if (framework === "opentui") {
    await import("@opentui/core");
    await import("@opentui/core/testing");
  } else {
    await import("@bettertui/core");
  }
  const importMs = performance.now() - importStart;

  // Phase 2: renderer creation + app build + first frame.
  const startupStart = performance.now();
  let target: MeasurementTarget;
  try {
    if (framework === "opentui") {
      const { createTestRenderer } = await import("@opentui/core/testing");
      const tr = await createTestRenderer({
        width: TERMINAL_WIDTH,
        height: TERMINAL_HEIGHT,
      });
      const handlers: Array<() => void> = [];
      tr.renderer.keyInput.on("keypress", () => {
        for (const handler of handlers) handler();
      });
      const { buildOpenTuiApp } = await import("./apps.opentui");
      const handle = buildOpenTuiApp(appId, {
        renderer: tr.renderer,
        onKey: (fn) => handlers.push(fn),
      });
      await tr.renderOnce();
      target = {
        handle,
        renderFrame: () => tr.renderOnce(),
        pressKey: (key) => tr.mockInput.pressKey(key),
      };
    } else {
      const { createTestRenderer } = await import("@bettertui/core");
      const tr = await createTestRenderer({
        width: TERMINAL_WIDTH,
        height: TERMINAL_HEIGHT,
      });
      const handlers: Array<() => void> = [];
      tr.renderer.keyHandler.on("keypress", () => {
        for (const handler of handlers) handler();
      });
      const { buildBetterTuiApp } = await import("./apps.bettertui");
      const handle = buildBetterTuiApp(appId, {
        renderer: tr.renderer,
        onKey: (fn) => handlers.push(fn),
      });
      tr.renderOnce();
      target = {
        handle,
        renderFrame: () => tr.renderOnce(),
        pressKey: (key) => tr.mockInput.pressKey(key),
      };
    }
    assertMeasurementCapabilities(appDef, target);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const failure: FailedRunResult = {
      framework,
      app: appId,
      error: `${message} — the app needs ~${appDef.scale ?? "?"} renderables`,
    };
    writeResult(framework, appId, failure);
    process.stderr.write(`[run] ${framework}/${appId}: BUILD FAILED — ${message}\n`);
    process.exit(0);
  }

  const startupMs = performance.now() - startupStart;

  const metrics: AppMetrics = await measureApp(framework, appDef, target, {
    importMs,
    startupMs,
  });
  writeResult(framework, appId, metrics);
  process.stderr.write(
    `[run] ${framework}/${appId}: frame=${metrics.frameGenerateMs}ms update=${metrics.updateLatencyMs}ms fps=${metrics.fps}\n`,
  );
  process.exit(0);
}

function writeResult(framework: FrameworkId, appId: string, result: RawResult): void {
  const outFile = join(APP_ROOT, "results", "raw", framework, `${appId}.json`);
  mkdirSync(dirname(outFile), { recursive: true });
  writeFileSync(outFile, JSON.stringify(result, null, 2));
}

main().catch((error: unknown) => {
  process.stderr.write(error instanceof Error ? (error.stack ?? error.message) : String(error));
  process.stderr.write("\n");
  process.exit(1);
});
