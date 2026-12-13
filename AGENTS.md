# AGENTS.md

## Critical Rules — Comments and Documentation

These rules are **critical** and apply to every change:

- **Always avoid writing unnecessary comments.** Never write comments that restate what the code already says (e.g. `// set x to 1` next to `x = 1`). Self-explanatory code gets no comment at all.
- **Rust:** follow **standard rustdoc style only** — `///` doc comments on items, `//!` for module/crate-level docs, `#[doc]` where appropriate. No other documentation style.
- **TypeScript:** follow **JSDoc style only** — `/** ... */` doc comments. No other documentation style.
- **No comments inside the code body** to explain logic; if a concept genuinely needs explaining, write it as a proper doc comment (rustdoc for Rust, JSDoc for TypeScript) on the relevant function, type, or module instead of an inline `//` comment.

## TurboRepo

- Build outputs must be `["dist/**"]`, not `[".next/**"]` — the default starter is Next.js-specific.
- `turbo.json` tasks: `build`, `dev`, `lint`, `format`, `format:check`, `typecheck`, `clean`. No `check-types` (renamed to `typecheck`).
- `format` and `format:check` tasks have `cache: false` since formatting is fast and should always run.
- **Cache cascading**: Modifying a shared dep (like `@bettertui/core`) triggers cache misses for all downstream packages. Running individual package builds masks broken dependents — always run `pnpm build` from root after a refactor.

## pnpm Workspace

- `pnpm-workspace.yaml` currently includes all packages under `packages/*`. The Rust engine lives in `packages/core/crates/engine/` and is built as a `cdylib` with the `napi` feature to produce the `bettertui_engine.node` addon (no separate `crates/bindings` directory).
- Use `pnpm@12.4.1` (pinned in `packageManager` field).
- **Package deletion order**: Update all dependents' package.json FIRST (remove the deleted package from their deps), THEN run `pnpm install -r`. The lockfile auto-regenerates. Deleting the package dir before updating dependents causes `pnpm install` to fail with unresolved workspace deps.

## Biome

- Configured in `biome.json` at root. All packages run `biome check src/` for lint.
- Union types must be single-line if they fit — biome rejects multi-line unions that fit on one line.
- Function signatures: biome formats single-line params when they fit on one line (e.g., `function foo(a: string, b: number): void` not multi-line).
- Biome is the **only** formatter and linter for TypeScript/JavaScript/JSON. No Prettier, no ESLint.

## Rust + TypeScript Interop

- The native addon is built from `packages/core/crates/engine/` with the `napi` feature via `napi build` (see `packages/core/package.json` `build:native` script); the engine crate's `build.rs` and `napi` feature handle `napi_build::setup()`.
- Rust structs with `new()` must also implement `Default` or clippy will error.
- `impl Into<String>` in function signatures creates monomorphizations — prefer accepting `String` directly or use a different pattern.

## Rust 2024 Edition

- **Unsafe blocks inside unsafe fns required.** Even inside an `unsafe fn`, you need an explicit `unsafe { }` block for unsafe operations. This is a 2024 edition change.
- **`div_ceil` is stable since 1.73.** No need to manually reimplement `(a + b - 1) / b` — use `a.div_ceil(b)`.
- **`sort_by_key` requires `Ord`.** The key function must return a type that implements `Ord`.

## GitHub Actions

- CI workflow in `.github/workflows/ci.yml` (with concurrency cancellation, job timeouts, Node 24 actions, and prebuilt native addon reuse across `typescript` and `e2e`).
- Runs Biome CI, Rust formatting check, Clippy (`--all-targets`, `--features napi`, `--no-default-features`) with `-D warnings`, TypeScript typecheck + `.test-d.ts` type tests, workspace build, Vitest tests, `cargo-nextest` + doctests, Miri FFI checks, real PTY E2E (`@microsoft/tui-test` and Rust examples), cross-platform macOS/Windows smoke checks, and doc link checks.
- Nightly workflow in `.github/workflows/nightly.yml` runs `cargo-llvm-cov` + merged Vitest coverage, multi-backend `tui-test` matrix (`alacritty`, `ghostty`, `rio`, `xtermjs`), deep proptests, and Criterion + Vitest benchmarks.

## Architecture

- **Canonical design docs:** `docs/architecture/` contains the definitive architecture. The root `CONTRIBUTING.md` is the older process summary; architecture and roadmap live under `docs/` (`docs/architecture/README.md`, `docs/ROADMAP.md`) — prefer those for design decisions.
- **First-class packages:** `@bettertui/core` (framework-agnostic vanilla TypeScript + Rust engine), `@bettertui/react` (React 19 reconciler adapter), `@bettertui/solid` (SolidJS universal renderer adapter), `@bettertui/shared` (pure type foundation), and `@bettertui/testing` (private headless testing utilities and Vitest matchers). Nothing may bypass Core.
- **`@bettertui/core` owns both TypeScript runtime and Rust engine:** The engine bridge (internal to core as `src/platform/`) imports `Command` and `CommandBuffer` from core. The Rust crates live in `packages/core/crates/` (`engine` and `benchmark`). `packages/core/turbo.json` tracks Rust `crates/**`, `Cargo.toml`, and `Cargo.lock` inputs so Turborepo invalidates `@bettertui/core:build` on Rust edits.
- **Testing setup:** Per-package Vitest 4.1 configs extend `vitest.shared.ts` (explicit `pool: "forks"` for native `napi-rs` safety) for Turborepo caching, while root `vitest.config.ts` provides `test.projects` for unified local runs and watch mode. Shared ANSI grid parsing (`parseAnsiGrid`, `ansiToTextGrid`, `stripAnsi`) lives in `@bettertui/core` (`src/testing/ansiGrid.ts`). Real PTY E2E tests use `@microsoft/tui-test` `0.1.1` (direct `program` launch, cross-platform) and cross-platform `portable-pty` + `vt100` for `packages/examples/rust`.

## Rust Workspace

- **There is no root `Cargo.toml`.** The Rust workspace root is `packages/core/Cargo.toml`. All cargo commands from the project root must pass `--manifest-path packages/core/Cargo.toml`. Root `package.json` scripts (`cargo:*`) include this flag automatically.

## Rust Engine Testing

- Run engine tests with nextest: `cargo nextest run --workspace --manifest-path packages/core/Cargo.toml` (configured via `packages/core/.config/nextest.toml`)
- Run doctests: `cargo test --doc --workspace --manifest-path packages/core/Cargo.toml`
- Run clippy: `cargo clippy --all-targets --manifest-path packages/core/Cargo.toml -- -D warnings`
- Run FFI Miri check: `cargo +nightly miri test --manifest-path packages/core/Cargo.toml --test ffi`
- All structs with `new()` must have `#[derive(Default)]` or manual Default impl.
- Module inception lint: `foo/foo.rs` triggers it — rename inner file (e.g., `foo/core.rs`).
- Snapshot tests use `insta` with `INSTA_UPDATE=no` in CI; update locally with `INSTA_UPDATE=always cargo test --manifest-path packages/core/Cargo.toml --test snapshot_test`.
- **Orphaned `tests.rs` files** — if `mod.rs` already has `#[cfg(test)] mod tests { ... }` with inline tests AND a separate `tests.rs` file exists, delete the `tests.rs`. Rustc fails with duplicate module definitions.

## Debugging and Logging Conventions

- **Debugging Code:** ALL debugging scripts and tools must be placed inside `packages/examples/src/debug/` ONLY. Never write standalone debug scripts in the root directory or under `scripts/`.
- **Log Files:** ALL application and debug log files MUST be placed in `logs/*` ONLY. Never write `.log` files to the root directory or outside `logs/`.

## Herdr Terminal UI Testing

- **Vendored skill:** `.agents/skills/herdr/SKILL.md` (upstream `herdrdev/herdr`, Apache-2.0) teaches agents the Herdr pane/agent CLI. It requires `HERDR_ENV=1` (agent running inside a Herdr-managed pane) — never use it to inspect or control a focused session from outside Herdr. The file header records its source and retrieval date; refresh it deliberately, not casually.
- **Local Windows install:** the desktop install (herdr-core `hc` 0.1.23) exposes a *different* CLI as `hc` (`%LOCALAPPDATA%\Programs\herdr-core\hc.exe`; `hc --skill` prints its manual). `hc` manages persistent child terminals (`t7`, `t1b`, …), not workspaces/panes, and is not on `PATH` by default — invoke it by full path. Do not mix `herdr` pane commands with `hc` terminal commands.
- **Local default config:** no config file exists at `%APPDATA%\herdr-core\config.toml` or `~/.config/herdr-core/config.toml`, so built-in defaults apply: `notes=false`, `draft_wait=60`, `wait_timeout=180`, headless terminals 200×120, `TERM=xterm-256color`, `COLORTERM=truecolor`, `TERM_PROGRAM=ghostty`. Server state lives in `%LOCALAPPDATA%\herdr-core\default\` (the `default` session).
- **Outside automation workflow** (agent not inside Herdr): create only your own terminals and clean up only those:
  - `hc ls` — list live terminals; read-only recon. Never `send`/`keys`/`kill`/`rm` a terminal you did not create.
  - `hc run --bg --name bettertui-ui --cwd packages/examples/vanilla-ts node dist/index.mjs` — launch the built examples launcher in a new terminal (build core + examples first; `pnpm dev` needs `tsx`, which fresh installs may not link); parse the returned t-ID from its output, never guess it.
  - `hc wait <t> --output "Filter examples"` — wait for first render. Use `hc wait`, never sleep/poll loops; one wait per tool call.
  - `hc read <t>` — visible screen; `hc read --lines 100 <t>` — screen plus history. Review layout and text at the default 200×120 headless size.
  - `hc keys <t> <key>` — send one key per call, then `hc read` after it settles. Verified against the launcher: any single key (Tab, Down, printable, even F5) currently activates the selected example after a short delay, despite the footer advertising Tab/Esc focus toggle and ↑↓/j/k navigation — treat the first keypress as "run selected" until the launcher key handling is fixed. `ctrl+c` quits from the menu.
  - `hc kill <t>` then `hc rm <t>` — remove only your test terminal when done.

## GitHub PR Flow

Binding for every task:

- **Issue first.** Every change is tied to a valid issue. Find or create the issue before starting work, and claim it with a comment (e.g. `Claiming this issue.`).
- **Stale claims.** If an issue was claimed more than 1 week ago and no PR has been opened, comment asking for a status update and whether you can take the task. Do not start until the claimant confirms. If there is no reply, wait 5 days after your status request, then comment that you are claiming the issue and begin work.
- **Branch names** use `type/<issue-number>-<short-kebab-description>` (e.g. `feat/142-widget-refresh-race`, `docs/29-github-pr-flow`). Use the same `type` values as commits: `feat`, `fix`, `docs`, `refactor`, `test`, `chore`.
- **Draft PR immediately (persistent development).** As soon as the first commit is pushed, open a **draft PR** linked to the issue (`Closes #<n>`) and keep committing directly to its branch until the work is done. The draft PR branch is the work's persistent home — do not work on un-pushed local branches. Mark ready-for-review only when validation (below) is complete.
- **Commits** follow the standard convention: `type(scope): subject`, imperative mood, body explains why, no generated attribution footers.
- **PR contents.** Every PR links a valid issue, describes the problem and approach, lists the exact validation commands run with results (never claim checks passed if they did not run), and calls out user-visible changes, permissions, network access, subprocesses, or new native dependencies. Include screenshots or terminal captures for UI changes.
- **No direct pushes to `main`.** Merge through PR/merge queue. Admin bypass is only for failures proven pre-existing (evidence in the PR) — never for failures caused by your own change.
- Local task registries (e.g. an `.agents/tasks/` folder) are deliberately **not** used: this repo's `.agents/` holds tracked skills, and the GitHub issue + draft PR branch is the persistent record here.
