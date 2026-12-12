# @bettertui/examples

> **Website:** [bettertui.dev](https://bettertui.dev) | **Source:** [github.com/localfirstai/bettertui](https://github.com/localfirstai/bettertui)

BetterTUI vanilla TypeScript examples and standalone executable.

18 active examples covering the core components (Box, Text, Input, Select,
Slider, TabSelect, ScrollBox, Canvas, Textarea, TextNode) and layout &
composition demos (layout system, z-index, multi-tab, relative positioning,
split-footer surfaces). Each example module exports `run(renderer)` +
`destroy(renderer)` and boots standalone under Bun through an
`import.meta.main` guard.

## Running

```bash
pnpm --filter @bettertui/core build     # engine + JS (needs cargo)
pnpm dev                                # interactive launcher (tsx)
bun src/component-examples/box.example.ts   # any example standalone (bun)
```

## Structure

```
src/
├── component-examples/   # the 10 core component examples
├── examples/             # layout & composition demos (+ inactive archive)
├── constants/            # menu themes, titles
├── lib/                  # shared helpers (standalone demo keys)
└── assets/               # images, textures
```

Dependencies: `@bettertui/core` (workspace).

## E2E tests

Black-box TUI tests drive the examples through a real PTY + terminal
emulator ([`@microsoft/tui-test`](https://github.com/microsoft/tui-test)),
asserting rendered screen text, key-driven interactions and clean exit
codes. They never run as part of the unit `vitest run`.

```bash
pnpm test:e2e            # full suite (~1 min): smoke + interactions + parity
```

- `e2e/examples.e2e.ts` — every active example boots under Bun through its
  `import.meta.main` guard, renders its marker and exits 0 on Ctrl+C.
- `e2e/interactions.e2e.ts` — real key events: typing, focus movement,
  selection, slider values, tab switching.
- `e2e/runner-parity.e2e.ts` — representative examples also boot under
  tsx/node via `scripts/e2e-run.ts` (the Bun-free path).
- `scripts/e2e-run.ts` — generic runner: `tsx scripts/e2e-run.ts <module>`.

Failure artifacts (screen SVG + session recording) land in `logs/e2e/`
(git-ignored).

## Related Documentation

- [Examples guide](../../../docs/examples.md)
- [@bettertui/core API](../../../docs/api/packages/core.md)
