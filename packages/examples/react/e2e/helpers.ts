import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import type { Backend } from "@microsoft/tui-test";
import { setTerminalDefaults, type TuiTest, withTerminal } from "@microsoft/tui-test/test";
import { expect } from "vitest";

export const PKG_ROOT = fileURLToPath(new URL("..", import.meta.url));

export const TERMINAL_SIZE = { cols: 100, rows: 30 } as const;

export const TEXT_TIMEOUT_MS = 20_000;
export const EXIT_TIMEOUT_MS = 30_000;

const require = createRequire(import.meta.url);
const TSX_ESM = pathToFileURL(require.resolve("tsx/esm")).href;

export const LAUNCHER_PROGRAM = [process.execPath, "--import", TSX_ESM, "src/index.tsx"];

/** Marker rendered by the launcher menu (filter placeholder). */
export const MENU_MARKER = "Filter examples...";

const VALID_BACKENDS: readonly Backend[] = ["alacritty", "ghostty", "rio", "xtermjs"];

/**
 * Resolve the terminal emulator backend from `TUI_TEST_BACKEND`, defaulting to
 * `alacritty`.
 */
function resolveBackend(): Backend {
  const value = process.env.TUI_TEST_BACKEND as Backend | undefined;
  if (value && VALID_BACKENDS.includes(value)) {
    return value;
  }
  return "alacritty";
}

/**
 * Child env for e2e programs: inherit the runner environment, force a
 * colour-capable TERM and strip NO_COLOR so examples render styled output.
 */
function buildChildEnv(): Record<string, string | number | boolean> {
  const env: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (value !== undefined) {
      env[key] = value;
    }
  }
  env.TERM = "xterm-256color";
  env.COLORTERM = "truecolor";
  delete env.NO_COLOR;
  return env;
}

setTerminalDefaults({
  backend: resolveBackend(),
  cols: TERMINAL_SIZE.cols,
  rows: TERMINAL_SIZE.rows,
  cwd: PKG_ROOT,
  env: buildChildEnv(),
  timeouts: {
    text: TEXT_TIMEOUT_MS,
    command: EXIT_TIMEOUT_MS,
    exit: EXIT_TIMEOUT_MS,
    ready: 20_000,
  },
  artifacts: { dir: "logs/e2e", onFailure: "all", includeRecording: true },
  recording: { directory: "logs/e2e" },
  trace: { mode: "on-failure", directory: "logs/e2e/traces" },
});

/**
 * Launch the React launcher directly in a PTY, wait for the menu to render,
 * run `fn`, and assert the launcher exits cleanly (code 0) on Ctrl+C.
 */
export async function withBootedLauncher(fn: (terminal: TuiTest) => Promise<void>): Promise<void> {
  await withTerminal({ program: LAUNCHER_PROGRAM }, async (terminal) => {
    await terminal.getByText(MENU_MARKER).expect({ timeout: TEXT_TIMEOUT_MS });
    await fn(terminal);
    await quitLauncher(terminal);
  });
}

/**
 * Navigate the menu to the example at `index` (registry order, 0-based) and
 * run it. The filter input is focused at boot, so focus is moved to the
 * list with Tab before navigating; the initial selection is the first
 * example.
 */
export async function runExampleByIndex(terminal: TuiTest, index: number): Promise<void> {
  await terminal.press("Tab");
  for (let i = 0; i < index; i++) {
    await terminal.press("Down");
  }
  await terminal.press("Enter");
}

/**
 * Send Ctrl+C and assert the launcher exited cleanly (code 0).
 */
export async function quitLauncher(terminal: TuiTest): Promise<void> {
  await terminal.press("Ctrl+C");
  await terminal.waitExit({ timeout: EXIT_TIMEOUT_MS });
  const { exited } = await terminal.state();
  expect(exited).toBe(0);
}
