# Testing

Testing is a first-class part of BetterTUI. See the [Testing guide](guides/testing.md) for commands, CI workflows, and configuration details.

## Testing Pyramid

| Tier | Tooling | Scope |
|------|---------|-------|
| **1. Fast Unit & Visual Grid** | `cargo nextest` + `vt100` + `insta` + `proptest`; Vitest 4.1 (`vitest.shared.ts` + root `vitest.config.ts` projects) | Rust engine modules, VT property tests, visual rendered-screen snapshots, TS command buffer/reconciler/validation/hooks, shared `parseAnsiGrid` helpers, `.test-d.ts` type tests |
| **2. Native Bridge & Adapter Integration** | Vitest (`pool: "forks"`), `@bettertui/core` testing utilities, `@bettertui/testing` | TS/React/Solid suites running against the real built `bettertui_engine.node` addon |
| **3. Cross-Platform Real PTY E2E** | `@microsoft/tui-test` `0.1.1` (TS & React examples) and cross-platform `portable-pty` + `vt100` (`packages/examples/rust`) | Real pseudo-terminal boot, interactive keyboard flows, OSC titles, SIGWINCH resize, clean exit codes, on-failure HTML/SVG/asciicast traces |

## Quality Gates

| Gate | Command / Tool | Coverage |
|------|----------------|----------|
| Rust engine unit & integration tests | `cargo nextest run --workspace --profile ci --manifest-path packages/core/Cargo.toml` + `cargo test --doc` | Engine crates, snapshots (`INSTA_UPDATE=no`), VT proptests |
| Rust fmt / Clippy / features | `cargo fmt --all --check`, `cargo clippy --all-targets`, `--features napi`, `--no-default-features` | Style, warnings-as-errors, feature-gate correctness |
| Rust FFI memory safety | `cargo +nightly miri test --manifest-path packages/core/Cargo.toml --test ffi` | Stacked Borrows / UB detection for raw-pointer FFI |
| TypeScript lint, format, typecheck, build | `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm build` | Biome + TypeScript + Turborepo cache graph (`packages/core/turbo.json` tracks Rust `crates/**` inputs) |
| TypeScript unit, integration & type tests | `pnpm test`, `pnpm test:types`, `pnpm exec vitest run --project scripts` | All packages (via Turborepo) + `.test-d.ts` public type contracts |
| Real PTY E2E | `pnpm test:e2e`, `cargo nextest run --release --manifest-path packages/examples/rust/Cargo.toml` | Vanilla TS, React, and Rust example suites |
| Cross-platform smoke | CI matrix (`macos-15`, `windows-latest`) + native `.node` load smoke tests in `build-native.yml` | Verifies native addon compilation & runtime execution across OSes |
| Nightly coverage, multi-backend E2E & benchmarks | `.github/workflows/nightly.yml` | `cargo-llvm-cov`, merged Vitest V8 coverage, `alacritty`/`ghostty`/`rio`/`xtermjs` E2E matrix, Criterion + Vitest bench |
