import { setTerminalDefaults, type TuiTest } from "@microsoft/tui-test/test";

/**
 * Shared harness for the black-box e2e suites: every example is driven through
 * a real PTY + terminal emulator (tui-test) with a deterministic bash shell,
 * a fixed 100x30 viewport and a stable colour-capable TERM.
 */

export const PKG_ROOT = new URL("..", import.meta.url).pathname;

export const TERMINAL_SIZE = { cols: 100, rows: 30 } as const;

export const TEXT_TIMEOUT_MS = 20_000;
export const COMMAND_TIMEOUT_MS = 30_000;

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
 * Submit `command` in the shell, wait until `marker` is rendered, then send
 * Ctrl+C and assert the app exited cleanly (code 0).
 */
export async function bootExpectAndQuit(
  terminal: TuiTest,
  command: string,
  marker: string,
): Promise<void> {
  await terminal.submit(command);
  await terminal.getByText(marker).expect({ timeout: TEXT_TIMEOUT_MS });
  await terminal.press("Ctrl+C");
  await terminal.waitCommand({ timeout: COMMAND_TIMEOUT_MS });
  await terminal.expectExitCode(0, { timeout: COMMAND_TIMEOUT_MS });
}

/**
 * Submit `command` and wait until `marker` is rendered. The app stays running
 * for interaction; pair with {@link quitApp} when done.
 */
export async function bootApp(terminal: TuiTest, command: string, marker: string): Promise<void> {
  await terminal.submit(command);
  await terminal.getByText(marker).expect({ timeout: TEXT_TIMEOUT_MS });
}

/**
 * Send Ctrl+C and assert the foreground app exited cleanly (code 0).
 */
export async function quitApp(terminal: TuiTest): Promise<void> {
  await terminal.press("Ctrl+C");
  await terminal.waitCommand({ timeout: COMMAND_TIMEOUT_MS });
  await terminal.expectExitCode(0, { timeout: COMMAND_TIMEOUT_MS });
}
