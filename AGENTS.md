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

- CI workflow in `.github/workflows/ci.yml`.
- Runs Biome CI, Rust formatting check, Clippy with `-D warnings`, TypeScript typecheck, and workspace build.
- Separate job for `cargo test --manifest-path packages/core/Cargo.toml`.

## Architecture

- **Canonical design docs:** `docs/architecture/` contains the definitive architecture. The root `CONTRIBUTING.md` is the older process summary; architecture and roadmap live under `docs/` (`docs/architecture/README.md`, `docs/ROADMAP.md`) — prefer those for design decisions.
- **Two planned first-class packages.** `@bettertui/core` is the **public, first-class package for vanilla / native TypeScript** (framework-agnostic: CommandBuffer, Command protocol, Runtime class, tree manipulation, createReconciler(), native bridge) — **implemented**. `@bettertui/react` is the **planned public, first-class React adapter** — React apps will install only `@bettertui/react`, which depends on core and pulls it in automatically. The `packages/react` directory is a placeholder; the React adapter is **not implemented yet**. Nothing may bypass Core.
- **`@bettertui/core` is the framework-agnostic foundation:** Contains the CommandBuffer, Command protocol, Runtime class, tree manipulation (Instance, TextInstance), HostConfig types, and the framework-agnostic createReconciler(). Zero React dependency. Future adapters (Vue, Solid, Svelte) depend on core directly.
- **`@bettertui/react` is the planned React adapter:** When built, it will absorb the old `@bettertui/reconciler` and `@bettertui/runtime` packages, containing the react-reconciler HostConfig, createRenderer, render(), RuntimeProvider, useRuntime, hooks (useTheme, useFocus, useKeyboard, etc.), and components. Internal implementation details are not exported. **Currently a placeholder — not implemented.**
- **`@bettertui/reconciler` and `@bettertui/runtime` removed:** Absorbed into `@bettertui/react` (React-specific parts) and `@bettertui/core` (framework-agnostic parts). Do not reference these packages.
- **`@bettertui/core` owns both TypeScript runtime and Rust engine:** The engine bridge (internal to core as `src/platform/`) imports `Command` and `CommandBuffer` from core. The Rust crates live in `packages/core/crates/` — `engine`, `widgets`, `terminal`, and `bindings`. Everything from the Rust crates is exposed through `@bettertui/core` only.
- **`@bettertui/shared` is the type foundation:** Pure type definitions, zero runtime dependencies. Both core and react re-export shared types.
- **No `@bettertui/testing` package:** Testing is done with per-package Vitest suites (e.g. `*.test.ts` next to source). There is no separate testing package or headless harness. When the React adapter exists, its output will be asserted via `renderToStringAsync` (planned for `packages/react/src/testing.ts`). Do not create `@bettertui/testing`.
- **Proposed but not yet created packages:** The architecture documents reference packages that don't exist yet: `@bettertui/protocol`, `@bettertui/renderer`, `@bettertui/hooks`, `@bettertui/animations`, `@bettertui/editor`, `@bettertui/graphics`.
- **Node model design:** The architecture specifies `slotmap`-based arena allocation with generational indices (`NodeId` = `slotmap::DefaultKey`, 8 bytes). The TypeScript `NodeId` is currently `string` — this will need to change when the Rust engine is implemented.

## Rust Workspace

- **There is no root `Cargo.toml`.** The Rust workspace root is `packages/core/Cargo.toml`. All cargo commands from the project root must pass `--manifest-path packages/core/Cargo.toml`. Root `package.json` scripts (`cargo:*`) include this flag automatically.

## Rust Engine Testing

- Run engine tests: `cargo test --manifest-path packages/core/Cargo.toml --lib`
- Run all tests: `cargo test --manifest-path packages/core/Cargo.toml`
- Run clippy: `cargo clippy --manifest-path packages/core/Cargo.toml --lib -- -D warnings`
- All structs with `new()` must have `#[derive(Default)]` or manual Default impl.
- Module inception lint: `foo/foo.rs` triggers it — rename inner file (e.g., `foo/core.rs`).
- The only Rust crate with a unit-test suite co-located in `#[cfg(test)]` blocks is `bettertui-engine`. (The engine test build currently has a compilation issue in `terminal/vt.rs` that must be fixed before the suite is green.)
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
