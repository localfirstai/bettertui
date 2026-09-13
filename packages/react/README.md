# @bettertui/react

> **Website:** [bettertui.dev](https://bettertui.dev) | **Docs:** [bettertui.dev/docs](https://bettertui.dev/docs) | **Source:** [github.com/localfirstai/bettertui](https://github.com/localfirstai/bettertui)

**React 19 adapter for BetterTUI.** React apps install **only** `@bettertui/react` — it depends on `@bettertui/core` and resolves it automatically.

## Overview

- **Reconciler** — `createRoot(renderer)` returns a root with `render()` / `unmount()`
- **Hooks** — `useRuntime`, `useFocus`, `useKeyboard`, `useTheme`, `useTimeline`, `useTerminalDimensions`, `useEffectEvent`
- **Runtime context** — `RuntimeContext`, `useRuntimeContext`
- **JSX types** — lowercase intrinsic elements (`<box>`, `<text>`, `<input>`, …) via global JSX namespace augmentation, plus prop types `BoxProps`, `TextProps`, `InputProps`, `ScrollBoxProps`
- **DevTools** — optional React DevTools integration via `initReactDevTools()`
- **Dependencies** — `@bettertui/core`, `@bettertui/shared`, `react-reconciler`; peer `react@>=19`

## Installation

```bash
npm install @bettertui/react
```

## Quick start

```tsx
import { CliRenderer } from "@bettertui/core";
import { createRoot } from "@bettertui/react";

function App() {
  return <text>Hello, terminal!</text>;
}

const renderer = new CliRenderer();
const root = createRoot(renderer);

renderer.start();
root.render(<App />);
```

## Features

- React concurrent root with a mutation-mode host config
- Runtime context provider wired to the renderer
- Focus, keyboard, theme, and terminal dimension hooks
- JSX type support with autocomplete for all intrinsic elements
- Test suite covering host config behaviour and public hook exports

## Related Documentation

- [Website](https://bettertui.dev)
- [`@bettertui/core` on npm](https://www.npmjs.com/package/@bettertui/core) — the engine dependency this adapter wraps
- [GitHub repository](https://github.com/localfirstai/bettertui)
- [API reference](../../docs/api/packages/react.md)
- [Architecture overview](../../docs/architecture/overview.md)
- [Getting started](../../docs/guides/getting-started.md)
