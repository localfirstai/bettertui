import { readdirSync, rmSync } from "node:fs";
import { join } from "node:path";

/**
 * Vitest globalSetup for the React e2e suites: prunes tui-test artifacts
 * (failure bundles, SVGs, HTML reports, traces and asciinema recordings) left
 * behind by previous runs so `logs/e2e` only ever holds the current run's
 * artifacts.
 */
export default function pruneArtifacts(): void {
  const dir = join(import.meta.dirname, "..", "logs", "e2e");
  rmSync(join(dir, "traces"), { recursive: true, force: true });

  let entries: string[] = [];
  try {
    entries = readdirSync(dir);
  } catch {
    return;
  }
  for (const entry of entries) {
    if (
      /^(tui-test-|failure-)/.test(entry) ||
      /\.(cast|svg|html|json)$/.test(entry) ||
      entry === "junit.xml"
    ) {
      rmSync(join(dir, entry), { recursive: true, force: true });
    }
  }
}
