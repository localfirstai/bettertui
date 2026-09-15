# @bettertui/benchmark-comparison

Head-to-head benchmark harness comparing **OpenTUI** and **BetterTUI** using
**published npm packages only** — no workspace references, no local builds.
The measured output of this harness is the single source of truth for the
website's `/benchmark` page.

## Scope

| Package           | Version | On-disk size                                                             |
| ----------------- | ------- | ------------------------------------------------------------------------ |
| `@opentui/core`   | 0.5.11  | 13,370 KiB                                                               |
| `@bettertui/core` | 0.1.1   | 25,541 KiB (core + `@bettertui/shared` + `@bettertui/core-darwin-arm64`) |

Both are installed from the npm registry (verify with `realpath
node_modules/@opentui/core` — it must point into the pnpm store, not a
workspace link).

## How it works

- Each framework renders the **same 10 workloads** (hello-world, counter,
  large-list 10k, large-table ~21k, large-tree 5.1k, dashboard, markdown 600
  lines, animation, terminal-scroll 2k, stress ~51k) into a headless
  120×40 test renderer.
- Per workload the harness measures: module import time, startup time,
  dirty-frame render time, single-update time, bulk-update time, input
  latency, scroll latency, computed FPS, smoothness, CPU, process RSS
  (final + burst peak), and install size.
- Every framework×workload pair runs in a **fresh process, repeated
  `--runs` times** (default 3). Within a run, each timing phase collects up
  to 60 samples; headline numbers are **medians** (robust against GC pauses
  and scheduler noise) with the full distribution (mean/p95/stddev/CV%)
  stored in `stats`. Across runs the orchestrator takes the element-wise
  median and records reproducibility as a `stability` block (CV% of frame
  time, fps and RSS, plus failed-run count).
- Per-run raw outputs are snapshotted to `results/runs/` before aggregation,
  so any run can be audited afterwards.
- Frame timing is wall-clock `performance.now()` around the framework's own
  render entry (`renderer.loop()` for OpenTUI, `renderer.render()` for
  BetterTUI) — the only fair common basis across the two APIs.
- Failures (e.g. OpenTUI hitting its native renderable cap) are recorded as
  structured results, not hidden; a build failure skips the remaining
  repeats for that pair.

## Usage

```bash
pnpm --filter @bettertui/benchmark-comparison install

pnpm --filter @bettertui/benchmark-comparison bench              # full run, both frameworks, 3 runs
pnpm --filter @bettertui/benchmark-comparison bench:quick        # smoke run: --quick --runs=2
pnpm --filter @bettertui/benchmark-comparison bench:ot           # OpenTUI only
pnpm --filter @bettertui/benchmark-comparison bench:bt           # BetterTUI only
pnpm --filter @bettertui/benchmark-comparison compare            # aggregate + archive + export website data
pnpm --filter @bettertui/benchmark-comparison compare:local      # aggregate + archive, no website export
pnpm --filter @bettertui/benchmark-comparison bench:diff         # regression diff of the 2 newest archives
pnpm --filter @bettertui/benchmark-comparison typecheck
pnpm --filter @bettertui/benchmark-comparison lint
```

Extra orchestrator flags (pass through `bun run src/bench/orchestrator.ts --<flag>`):

- `--runs=N` — fresh-process repeats per pair (1–20, default 3)
- `--app=hello-world,counter` — restrict to specific workloads
- `--quick` — halve every sample count (same as `BENCH_QUICK=1`)
- `--framework=opentui|bettertui` — restrict to one framework
- `--manifest-only` — regenerate `manifest.json` without measuring

The orchestrator warns when the machine's load average exceeds the CPU count
— results taken under load are noisy and should be re-run.

Run the scripts **from this directory only** — resolving from elsewhere can
silently pull packages from the bun cache.

## Analysis features

- **Verdict noise band** — `compare` only declares a winner when the frame
  time gap exceeds `max(5%, 2× cross-run frame CV)`; smaller gaps are
  reported as `Even`. This stops run-to-run noise from manufacturing wins.
- **Parity guard** — if the two frameworks end up with >10% different node
  counts for the same workload (workload drift after an API change), the
  summary flags it instead of comparing apples to oranges.
- **History + regression diff** — every `compare` archives its
  `comparison.json` under `results/history/<timestamp>/`; `bench:diff`
  compares the two newest archives per app/framework/metric and flags
  adverse moves beyond ±10%.

## Output

- `results/raw/<framework>/<app>.json` — aggregated (median-of-runs) result
  per pair, consumed by the exporter
- `results/runs/<framework>/<app>.r<k>.json` — per-run snapshots (git-ignored)
- `results/comparison.json` — paired aggregates consumed by the exporter
- `results/history/<timestamp>/comparison.json` — frozen archive per compare
- `results/manifest.json` — environment record (runtime, OS, CPU, loadavg, versions)
- `results/summary.md` — human-readable summary table

`compare` also regenerates `apps/website/src/lib/bench/measuredData.ts` from
`comparison.json`. After regenerating, re-run biome on the website.

## Headline results

Environment: bun 1.4.2 · darwin 25.6.0 · Apple M4 · headless 120×40.
Dirty-frame render time, OpenTUI/BetterTUI in ms (absolute values vary
run-to-run with machine load; verdict directions were stable across three
full runs on 2026-09-13):

| Workload           | OpenTUI          | BetterTUI | Faster                           |
| ------------------ | ---------------- | --------- | -------------------------------- |
| hello-world        | 0.03             | 0.03      | OpenTUI 1.3×                     |
| counter            | 0.02             | 0.04      | OpenTUI 1.8×                     |
| large-list 10k     | 12.8             | 21.1      | OpenTUI 1.7×                     |
| large-table ~21k   | **build failed** | 67.0      | BetterTUI (OpenTUI cannot build) |
| large-tree 5.1k    | 96.8             | 32.7      | **BetterTUI 3.0×**               |
| dashboard          | 0.22             | 0.27      | OpenTUI 1.2×                     |
| markdown 600       | 0.99             | 1.09      | OpenTUI 1.1×                     |
| animation          | 0.04             | 0.04      | ~tie (OpenTUI 1.1×)              |
| terminal-scroll 2k | 0.24             | 6.8       | OpenTUI 28.8×                    |
| stress ~51k        | **build failed** | 165.4     | BetterTUI (OpenTUI cannot build) |

Where each framework wins:

- **OpenTUI**: small/simple app frames, scrolling (`ScrollBox` on BetterTUI
  is currently slow), large flat lists, smaller install size.
- **BetterTUI**: large tree frames (3.0×), memory on large workloads
  (RSS 133 vs 335 MB on large-list, 91 vs 284 MB on large-tree), module
  import time (~2–3× faster), and it builds+renders workloads beyond
  OpenTUI's native renderable cap.

Note: results above predate the v2 harness (means, single run). The next
full run reports medians with stability data — expect small shifts in
absolute numbers, and `Even` verdicts where gaps are inside the noise band.

### OpenTUI native renderable cap

`@opentui/core` cannot create more than **16,382** (2^14−2) native
renderables in one renderer — verified empirically on both 0.4.3 and 0.5.11.
Large-table (~21k renderables) and stress (~51k) fail at build time with
"Failed to create native renderable". These are reported as structured
failures in `comparison.json` and rendered as such on the website.
