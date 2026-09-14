# @bettertui/examples-react

> **Website:** [bettertui.dev](https://bettertui.dev) | **Source:** [github.com/localfirstai/bettertui](https://github.com/localfirstai/bettertui)

BetterTUI React examples — React ports of the vanilla TypeScript examples,
driven through a shared launcher.

18 registered examples mirroring the vanilla set (Box, Text, Input, Select,
Slider, TabSelect, ScrollBox, Canvas, Textarea, TextNode + the layout &
composition demos) as React components under `src/component-examples/` and
`src/examples/`.

## Running

```bash
pnpm --filter @bettertui/core build     # engine + JS (needs cargo)
pnpm --filter @bettertui/react build
pnpm dev                                # launcher (tsx src/index.tsx)
```

Launcher keys: the filter input is focused first; Tab/Esc switch focus
between filter and list, Up/Down navigate, Enter runs the selected example,
Escape returns to the menu, Ctrl+C quits (exit 0).

## Structure

```
src/
├── index.tsx             # launcher entry (createCliRenderer + createRoot)
├── launcher/             # registry, menu screen, menu options
├── component-examples/   # the 10 core component examples (React)
├── examples/             # layout & composition demos (React)
├── lib/                  # shared helpers (useCommonDemoKeys)
├── constants/            # themes, titles
└── assets/               # images, textures
```

Dependencies: `@bettertui/core`, `@bettertui/react` (workspace), `react`.

## E2E tests

Black-box TUI tests drive the real launcher through a PTY + terminal
emulator ([`@microsoft/tui-test`](https://github.com/microsoft/tui-test)),
asserting rendered screen text, filter/menu navigation and clean exit
codes. They never run as part of the unit `vitest run`.

```bash
pnpm test:e2e            # full suite: menu flow + all 18 components
```

- `e2e/launcher.e2e.ts` — menu boot, filter narrowing, run + Escape return,
  quit.
- `e2e/components.e2e.ts` — every registered example runs from the launcher
  (Tab + Down/Enter navigation), renders its marker and exits 0.

Failure artifacts (screen SVG + session recording) land in `logs/e2e/`
(git-ignored).
