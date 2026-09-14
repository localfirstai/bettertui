# Examples

Examples live in `packages/examples/` in two flavors that cover the same demos:

- `vanilla-ts/` (`@bettertui/examples`) — built directly on `@bettertui/core` and the native Rust engine (no React). Each example exports `meta` + `Example` + `run(keyInput)` + `destroy(keyInput)`.
- `react/` (`@bettertui/examples-react`) — the same examples as React function components rendered through `@bettertui/react` (`createRoot`, JSX, hooks).

Categories: rendering, layout, input, widgets, animation, split-footer surfaces, and more.

## Running

```bash
pnpm --filter @bettertui/core build:native

# vanilla-ts (core-only)
pnpm --filter @bettertui/examples dev            # interactive launcher
pnpm --filter @bettertui/examples dev <slug>     # single example

# react
pnpm --filter @bettertui/examples-react dev      # interactive launcher
```

## Other apps

`apps/website` is an Astro/Starlight docs + landing site. It does not depend on engine packages.

## See also

- [@bettertui/core API](api/packages/core.md)
- [Getting started guide](guides/getting-started.md)
