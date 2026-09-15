import { readdirSync, rmSync } from "node:fs";
import { join } from "node:path";

/**
 * Vitest globalSetup for the e2e suites: prunes tui-test artifacts (failure
 * SVGs and asciinema recordings) left behind by previous runs so `logs/e2e`
 * only ever holds the current run's artifacts. Debug captures are kept.
 */
export default function pruneArtifacts(): void {
  const dir = join(import.meta.dirname, "..", "logs", "e2e");
  let entries: string[] = [];
  try {
    entries = readdirSync(dir);
  } catch {
    return;
  }
  for (const entry of entries) {
    if (/^tui-test-.*\.svg$/.test(entry) || /\.cast$/.test(entry)) {
      rmSync(join(dir, entry), { force: true });
    }
  }
}
