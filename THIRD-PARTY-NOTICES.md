# Third-Party Notices

This file documents third-party material bundled in, compiled into, or
otherwise distributed as part of BetterTUI, and the licenses that apply to it.

BetterTUI itself is licensed under the MIT License — see [`LICENSE`](./LICENSE).
That single license governs the BetterTUI project. The licenses listed below
apply **only** to the respective third-party components, under their own terms.

Complete license texts for every third-party license referenced here are kept
as standalone files in the [`LICENSES/`](./LICENSES) directory:

| SPDX identifier | Text |
|---|---|
| `MIT` | [`LICENSES/MIT.txt`](./LICENSES/MIT.txt) |
| `Apache-2.0` | [`LICENSES/Apache-2.0.txt`](./LICENSES/Apache-2.0.txt) |
| `GPL-3.0-or-later` | [`LICENSES/GPL-3.0-or-later.txt`](./LICENSES/GPL-3.0-or-later.txt) |

---

## Summary

| # | Component | Version | SPDX | How it is used | Where it ends up |
|---|---|---|---|---|---|
| 1 | cfonts (Rust crate) | 1.3 | GPL-3.0-or-later | Cargo dependency, statically compiled into the engine | `bettertui_engine.node` in published `@bettertui/core` platform packages |
| 2 | cfonts (ASCII font data) | 0.2.x | GPL-3.0-or-later | Vendored JSON data files | Bundled into `dist/index.mjs` of published `@bettertui/core` |
| 3 | Nerd Fonts (glyph name data) | 3.4.0 | MIT | Vendored data file, compiled into the engine via `build.rs` | Embedded in `bettertui_engine.node` |
| 4 | Droid Sans Mono Nerd Font | 1.00-113 (patched) | Apache-2.0 | Bundled typeface, `include_bytes!` in the engine | Embedded in `bettertui_engine.node` |

---

## Notices

### 1. cfonts — Rust crate

- **Upstream**: <https://github.com/dominikwilkowski/cfonts>
- **Crate**: `cfonts` v1.3, declared in `packages/core/crates/engine/Cargo.toml`
- **Copyright**: Copyright (c) Dominik Wilkowski
- **License**: GPL-3.0-or-later —
  [`LICENSES/GPL-3.0-or-later.txt`](./LICENSES/GPL-3.0-or-later.txt)
- **Used by**: `packages/core/crates/engine/src/font/ascii.rs` — the engine's
  ASCII-art rendering path calls `cfonts::render()`, so the crate's machine
  code is statically compiled into the distributed `bettertui_engine.node`
  native addon.

### 2. cfonts — ASCII font data (vendored)

- **Upstream**: <https://github.com/dominikwilkowski/cfonts>
- **Files**: `packages/core/src/lib/fonts/tiny.json`, `block.json`,
  `shade.json`, `slick.json`, `huge.json`, `grid.json`, `pallet.json`
- **Copyright**: Copyright (c) Dominik Wilkowski
- **License**: GPL-3.0-or-later —
  [`LICENSES/GPL-3.0-or-later.txt`](./LICENSES/GPL-3.0-or-later.txt)
- **Used by**: `packages/core/src/lib/asciiFont.ts` and the TS `asciiFont`
  exports; the JSON files are bundled into the published `dist/index.mjs`.

### 3. Nerd Fonts — glyph name data

- **Upstream**: <https://github.com/ryanoasis/nerd-fonts>
- **Files**: `packages/core/crates/engine/fonts/glyphnames.json` (v3.4.0)
- **Copyright**: Copyright (c) 2014 Ryan L McIntyre
- **License**: MIT — [`LICENSES/MIT.txt`](./LICENSES/MIT.txt)
- **Used by**: `packages/core/crates/engine/build.rs`, which generates
  `builtin.rs` (10,764 icon glyphs) compiled into the engine.

### 4. Droid Sans Mono Nerd Font (bundled typeface)

- **Files**: `packages/core/crates/engine/fonts/DroidSansMNerdFont-Regular.otf`
- **Upstream**: Droid Sans Mono v1.00-113 (designed by Ascender Corporation,
  commissioned by Google), patched with Nerd Font glyphs
  (<https://github.com/ryanoasis/nerd-fonts>)
- **Copyright**: Copyright (c) 2007 Google Inc. / Ascender Corporation (base
  font); Copyright (c) 2014 Ryan L McIntyre (Nerd Fonts patch)
- **License**: Apache-2.0 — [`LICENSES/Apache-2.0.txt`](./LICENSES/Apache-2.0.txt)
- **Used by**: `packages/core/crates/engine/src/font/loader.rs`
  (`include_bytes!`), embedded in the engine binary.

---

## Acknowledgements

The following projects are **not** bundled in BetterTUI and carry no
distribution obligation here; they are credited voluntarily.

### OpenTUI

- **Upstream**: <https://github.com/anomalyco/opentui>
- **License**: MIT (<https://github.com/anomalyco/opentui/blob/main/LICENSE>)

BetterTUI is an independent project. OpenTUI is acknowledged as a reference
implementation of terminal UI concepts and is used as a benchmark comparison
target via its published npm packages (`apps/benchmark-comparison`). No
source code from OpenTUI is included in this repository or its published
packages.

### Herdr skill (vendored documentation)

- **Upstream**: <https://github.com/herdrdev/herdr> (`skills/herdr/SKILL.md`)
- **License**: Apache-2.0 — [`LICENSES/Apache-2.0.txt`](./LICENSES/Apache-2.0.txt)

The Herdr agent skill is vendored verbatim at `.agents/skills/herdr/SKILL.md`
as repo-local agent tooling (see `AGENTS.md`, "Herdr Terminal UI Testing").
It is documentation only and is not included in any published package.

---

## Distribution and compliance notes

1. The published `@bettertui/core` npm tarball (and its platform packages)
   contains: bundled JavaScript with the cfonts font JSON data inlined, and
   the `bettertui_engine.node` native binary containing statically compiled
   cfonts crate code, the generated glyph data, and the embedded Nerd Font
   typeface. Components 1–4 above therefore all ship inside published
   artifacts.

2. Components 1 and 2 are licensed `GPL-3.0-or-later`. Distributing them as
   part of BetterTUI packages labeled MIT means recipients receive
   GPL-licensed material under the GPL's terms (not under MIT), while the
   rest of BetterTUI remains MIT. The full GPL text in
   [`LICENSES/GPL-3.0-or-later.txt`](./LICENSES/GPL-3.0-or-later.txt) and the
   project's public source repository satisfy GPL transparency requirements.
