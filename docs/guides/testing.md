# Testing

BetterTUI uses a layered test setup spanning Rust unit/integration/snapshot/Miri checks, Vitest unit/type/integration tests, and real PTY E2E suites.

## TypeScript (Vitest + Turborepo)

Shared configuration lives in `vitest.shared.ts` (explicit `pool: "forks"` for native `napi-rs` safety, V8 coverage, and CI GitHub Actions + JUnit reporting). Each package extends it for Turborepo per-package caching, while the root `vitest.config.ts` exposes `test.projects` for unified local runs and watch mode.

```bash
pnpm test                                 # turbo run test (per-package cached, builds native addon first)
pnpm test --filter @bettertui/core        # single package
pnpm test:all                             # unified Vitest projects run across all packages + scripts
pnpm test:unit                            # unit tests only
pnpm test:integration                     # native integration tests
pnpm test:types                           # Vitest --typecheck (.test-d.ts public API contracts)
pnpm test:e2e                             # real PTY E2E suites (@microsoft/tui-test)
pnpm test:watch                           # unified local watch mode
pnpm lint                                 # Biome check
pnpm typecheck                            # tsc --noEmit per package
```

### Coverage Aggregation

Run per-package coverage with Turborepo blob reports and merge them into `coverage/merged/`:

```bash
VITEST_BLOB_REPORT=1 pnpm test:coverage
pnpm test:coverage:merge
```

### Multi-Backend PTY E2E

`@microsoft/tui-test` defaults to the `alacritty` terminal emulator backend and launches apps directly via `program` (no shell wrapper). Override the backend via `TUI_TEST_BACKEND`:

```bash
TUI_TEST_BACKEND=ghostty pnpm turbo run test:e2e --filter=@bettertui/examples
```

Supported values: `alacritty`, `ghostty`, `rio`, `xtermjs`. Failure diagnostics (HTML report, SVG, text, asciicast, and traces) are written under `packages/examples/*/logs/e2e/`.

## Rust (`cargo-nextest`, `insta`, `proptest`, `miri`, `llvm-cov`)

Repository nextest profiles live in `packages/core/.config/nextest.toml` and `packages/examples/rust/.config/nextest.toml`.

```bash
pnpm cargo:nextest                        # cargo nextest run --workspace (core)
pnpm cargo:test                           # cargo test (core)
pnpm cargo:clippy:all                     # clippy --all-targets -D warnings
pnpm cargo:fmt                            # rustfmt --all
pnpm cargo:cov                            # cargo-llvm-cov + nextest LCOV report
pnpm cargo:miri                           # Miri FFI undefined-behavior check (nightly)
```

Rust example PTY E2E tests (cross-platform `portable-pty` + `vt100`):

```bash
cargo nextest run --release --manifest-path packages/examples/rust/Cargo.toml
```

### Snapshots (`insta`)

CI runs with `INSTA_UPDATE=no`. To update Rust snapshots locally after intentional visual or structural changes:

```bash
INSTA_UPDATE=always cargo test --manifest-path packages/core/Cargo.toml --test snapshot_test
```

## Pre-commit

`.husky/pre-commit` runs `biome check --write --staged` and `pnpm run cargo:fmt`, then re-stages formatted files.
