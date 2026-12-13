import { fileURLToPath } from "node:url";
import type { Backend } from "@microsoft/tui-test";
import { setTerminalDefaults, type TuiTest, withTerminal } from "@microsoft/tui-test/test";
import { expect } from "vitest";

export const PKG_ROOT = fileURLToPath(new URL("..", import.meta.url));

export const TERMINAL_SIZE = { cols: 100, rows: 30 } as const;

export const TEXT_TIMEOUT_MS = 20_000;
export const EXIT_TIMEOUT_MS = 30_000;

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
 * Launch `program` directly in a PTY, wait until `marker` is rendered, then
 * send Ctrl+C and assert the app exited cleanly (code 0).
 */
export async function bootExpectAndQuit(program: string[], marker: string): Promise<void> {
  await withTerminal({ program }, async (terminal) => {
    await terminal.getByText(marker).expect({ timeout: TEXT_TIMEOUT_MS });
    await quitApp(terminal);
  });
}

/**
 * Launch `program` directly in a PTY, wait until `marker` is rendered, run
 * `fn`, and assert the app exits cleanly (code 0) on Ctrl+C.
 */
export async function withBootedApp(
  program: string[],
  marker: string,
  fn: (terminal: TuiTest) => Promise<void>,
): Promise<void> {
  await withTerminal({ program }, async (terminal) => {
    await terminal.getByText(marker).expect({ timeout: TEXT_TIMEOUT_MS });
    await fn(terminal);
    await quitApp(terminal);
  });
}

/**
 * Send Ctrl+C and assert the app exited cleanly (code 0).
 */
export async function quitApp(terminal: TuiTest): Promise<void> {
  await terminal.press("Ctrl+C");
  await terminal.waitExit({ timeout: EXIT_TIMEOUT_MS });
  const { exited } = await terminal.state();
  expect(exited).toBe(0);
}
