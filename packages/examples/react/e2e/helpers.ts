import { setTerminalDefaults, type TuiTest } from "@microsoft/tui-test/test";

/**
 * Shared harness for the React launcher e2e suites: the real launcher
 * (`src/index.tsx`) is driven through a PTY + terminal emulator (tui-test)
 * with a deterministic bash shell, a fixed 100x30 viewport and a stable
 * colour-capable TERM.
 *
 * Launcher keys: the filter input is focused first, Tab/Esc switch focus
 * between filter and list, Up/Down navigate, Enter runs the selected example,
 * Escape returns to the menu and Ctrl+C quits (exit 0).
 */

export const PKG_ROOT = new URL("..", import.meta.url).pathname;

export const TERMINAL_SIZE = { cols: 100, rows: 30 } as const;

export const TEXT_TIMEOUT_MS = 20_000;
export const COMMAND_TIMEOUT_MS = 30_000;

export const LAUNCHER_COMMAND = "./node_modules/.bin/tsx src/index.tsx";

/** Marker rendered by the launcher menu (filter placeholder). */
export const MENU_MARKER = "Filter examples...";

/**
 * Child env for the e2e shell: inherit the runner environment, force a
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
  shell: "bash",
  cols: TERMINAL_SIZE.cols,
  rows: TERMINAL_SIZE.rows,
  cwd: PKG_ROOT,
  env: buildChildEnv(),
  timeouts: {
    text: TEXT_TIMEOUT_MS,
    command: COMMAND_TIMEOUT_MS,
    exit: COMMAND_TIMEOUT_MS,
    ready: 20_000,
  },
  artifacts: { dir: "logs/e2e", onFailure: "svg" },
  recording: { mode: "on-failure", directory: "logs/e2e" },
});

/**
 * Submit the launcher command and wait for the menu to render.
 */
export async function bootLauncher(terminal: TuiTest): Promise<void> {
  await terminal.submit(LAUNCHER_COMMAND);
  await terminal.getByText(MENU_MARKER).expect({ timeout: TEXT_TIMEOUT_MS });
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
  await terminal.waitCommand({ timeout: COMMAND_TIMEOUT_MS });
  await terminal.expectExitCode(0, { timeout: COMMAND_TIMEOUT_MS });
}
