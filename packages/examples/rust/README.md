# @bettertui/examples — Rust (core engine)

> **Website:** [bettertui.dev](https://bettertui.dev) | **Source:** [github.com/localfirstai/bettertui](https://github.com/localfirstai/bettertui)

BetterTUI examples written entirely in Rust against the core engine crate
(`bettertui_engine`, `packages/core/crates/engine`) — a 1:1 mirror of the
vanilla TypeScript examples package: the same launcher, the same 18 examples,
the same interactions. No framework layer; every widget in `src/widgets/` is
built directly on the engine's node/style/taffy/framebuffer primitives.

## Running

```bash
cargo run -p bettertui-examples --bin bettertui-examples            # interactive launcher
cargo run -p bettertui-examples --bin box_example                   # any example standalone
cargo run -p bettertui-examples --bin bettertui-examples -- --light # launcher in light theme
```

The launcher menu mirrors the TS one: type to filter, `Tab`/`Esc` switch
between the filter and the list, `↑↓`/`j`/`k` navigate, `Enter` runs an
example, `Esc` returns from an example, `ctrl+c` quits.

## Structure

```
src/
├── main.rs                 # ExampleSelector launcher (port of src/index.ts)
├── app.rs                  # App host: raw mode, event loop, renderer
├── types.rs                # Example registry types
├── rich.rs                 # styled inline spans (SGR-encoded text)
├── constants/              # Saha themes, menu titles
├── widgets/                # engine-only widget kit (Panel, Input, SelectList,
│                           #   Slider, TabSelect, ScrollBox, TextArea,
│                           #   AsciiFontTitle, HalfBlockPass, …)
├── component_examples/     # the 10 core component examples
├── examples/               # layout & composition demos
└── bin/                    # one standalone binary per example
```

## The 18 examples

Components: Box — Layouts, Text — Styled Content, Input — Text Field,
Select — List Picker, Slider — Range Input, TabSelect — Tab Navigation,
ScrollBox — Scrollable List, Canvas (Screen) — App Shell, Textarea — Multi-line
Editor, TextNode — Rich Inline Markup.

Layout & Composition: Input & Select Layout Demo, Layout System Demo,
Nested Z-Index Demo, Multi-tab Demo, Relative Positioning Demo,
Split Footer Image Demo, Split Footer Plasma Image Demo,
Split Footer Streaming Demo.

## Engine-only deviations from the TypeScript examples

The vanilla-ts examples run on `@bettertui/core`, which adds a TypeScript
renderable layer on top of the engine. These examples use the engine crate
alone, so a few TS-side features have documented fallbacks:

- Border styles `thick` and `ascii` are not in the engine's `BorderStyle`
  (Solid/Double/Dashed/Dotted only; Dotted renders rounded corners) — they fall
  back to the closest style.
- The image demos cannot decode PNG assets without an image crate; they paint
  live procedural images (gradient, plasma, waves, rings, checker) through a
  `RenderPass` post-processing pass using the half-block technique instead.
- TS debug/dev-tool keybindings (console overlay, debug overlay, hit-grid dump)
  are renderer development tools without an engine counterpart and are not
  ported.
- Mouse interactions (slider drag, scroll-wheel) are not routed by the example
  host; the demos are fully keyboard-driven.

## Tests

```bash
cargo test    # widget-kit + rich-span unit tests
```

## Dependencies

- `bettertui_engine` (path: `../../core/crates/engine`)
- `crossterm` (raw mode, terminal size, event polling — the same terminal
  infrastructure the engine itself depends on)
- `bitflags` (span attribute flags)

## Related Documentation

- [Examples guide](../../../docs/examples.md)
- [Engine crate README](../../core/crates/engine/README.md)
- [Porting notes](PORTING.md) — how the TS modules map to the Rust kit
