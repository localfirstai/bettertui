# Porting notes — vanilla-ts examples → Rust (engine only)

Each `src/component_examples/*.rs` and `src/examples/*.rs` module ports one
vanilla-ts example. The Rust package lives in `packages/examples/rust/`.

## Required module shape (keep exactly)

```rust
use crate::app::{App, KeyEvent};
use crate::types::ExampleApp;

/// <Name> example - Rust port of the vanilla-ts `<file>.example.ts` module.
pub struct <Name>Example {
    // per-example state + node ids
}

impl <Name>Example {
    /// Factory used by the launcher and the standalone binary.
    pub fn create() -> Box<dyn ExampleApp> {
        Box::new(Self { ... })
    }
}

impl ExampleApp for <Name>Example {
    fn run(&mut self, app: &mut App) { /* build UI */ }
    fn destroy(&mut self, app: &mut App) { /* remove UI nodes */ }

    fn on_key(&mut self, _app: &mut App, _key: KeyEvent) -> bool { false }
    fn on_tick(&mut self, _app: &mut App) {}
}
```

- `create()` is a FREE function in the module (`mod_name::create`).
- `on_key` returns `true` when the key was consumed by the example.
- `run` must leave the tree clean on `destroy`: remove the example's root node
  with `app.engine().remove_node(root)` (children go with it).
- Interactive examples implement `on_key`; animated ones implement `on_tick`
  and call `app.request_render()` after mutating state.
- Register a `HalfBlockPass` via
  `app.renderer_mut().pipeline_mut().add_pass(Box::new(pass))` for per-pixel
  (half-block image) content; update its bounds from `app.layout_of(node)`.

## Widget kit (`crate::widgets::prelude::*`)

All widgets are thin structs over engine nodes. Colors come from
`bettertui_engine::tree::{Color, NamedColor}` (`Color::rgb`, `Color::parse(hex)`).

- `create_panel(app, parent, PanelOpts) -> NodeId` — Box-alike container.
  `PanelOpts::new().direction(FlexDirection::Row).width(px(20)).height(pct(100.0))
  .padding(1).gap(1).margin_left(2).margin_bottom(1).grow(1.0).shrink(0.0)
  .min_height(0).background(color).overflow(Overflow::Hidden)
  .border(BorderOpts::new(color).style(BorderStyle::Solid).focused_color(c)
  .title(" T ").title_align(TextAlign::Center).bottom_title(" q to return "))`.
  Border style note: engine has Solid/Double/Dashed/Dotted (Dotted = round).
  A panel with a border shows `title` from the top border; the bottom title is
  drawn by an absolute-positioned text line when needed.
- `create_text(app, parent, TextOpts) -> NodeId`,
  `set_text(app, node, content)` — content may be rich (SGR-encoded spans).
- `rich::{span, fg, bold_fg, encode_spans, Span, SpanAttrs}` — styled inline
  spans; `Span::new("x").fg(c).bold()`, `Span::new("x").bg(c)
  .attrs(SpanAttrs::INVERSE)`, `encode_spans(&[...]) -> String`.
- `InputField::new(app, parent, InputOpts)` — single-line input; `.value()`,
  `.set_value(app, s)`, `.clear(app)`, `.focus(app)`, `.blur(app)`,
  `.on_key(app, key) -> bool`, `InputOpts { placeholder, placeholder_color,
  text_color, focused_text_color, cursor_color, show_cursor, mask: Some('*'),
  width, height }`.
- `SelectList::new(app, parent, SelectOpts)` — list picker; `.on_key(app, key)
  -> bool` (arrows/pgup/pgdn/home/end/enter), `.selected_index()`,
  `.selected_option()`, `.take_activated() -> Option<usize>`,
  `.take_selection_changed()`, `.set_options(app, options)`,
  `.set_selected_index(app, i)`, `.set_visible_rows(app, n)`,
  `.focus(app)`, `.blur(app)`. `SelectColors { text, focused_text,
  selected_text, selected_background, description, selected_description,
  scroll_track, scroll_thumb }`.
- `Slider::new(app, parent, SliderOpts)` — `.on_key` (arrows/pgup/pgdn/home/
  end), `.value()`, `.set_value(app, v)`, `.take_changed()`,
  `SliderOpts { orientation: SliderOrientation::Horizontal|Vertical, min, max,
  step, value, track_length, show_value, colors: SliderColors { filled, track,
  thumb, value } }`.
- `TabSelect::new(app, parent, TabSelectOpts)` — `.on_key` (left/right/enter),
  `.selected_index()`, `.take_activated()`,
  `TabColors { text, selected_text, underline }`.
- `ScrollBox::new(app, parent, ScrollBoxOpts)` — scrollable line buffer;
  `.add_row(app, s)`, `.add_colored_row(app, s, color)`, `.insert_row(app, i, s)`,
  `.clear(app)`, `.on_key(app, key) -> bool`, `.set_visible_rows(app, n)`,
  `ScrollBoxOpts { width, height, border, grow, header: Some("COL1  COL2"),
  header_color, stick_to_bottom, scroll_step }`.
- `TextArea::new(app, parent, TextAreaOpts)` — multi-line editor; `.on_key
  -> bool`, `.text()`, `.stats() -> BufferStats { chars, words, lines }`,
  `.cursor()`, `.focus/.blur`, `TextAreaOpts { initial_text, visible_rows,
  text_color, cursor_color, wrap }`.
- `AsciiFontTitle::new(app, parent, AsciiFontOpts { text, font: "tiny".into(),
  color, margin_top, margin_bottom })` — `.estimated_height()`,
  `.set_color(app, c)`, `.set_visible(app, b)`.
- `TimeToFirstDrawText::new(app, parent, color)` — `.update(app)` once per tick.
- `HalfBlockPass::new(id, (x, y, w, h), Box::new(PlasmaSource::new()))` +
  `GradientSource` — per-pixel half-block images; `.set_bounds((x, y, w, h))`.
- `set_visible(app, node, bool)`, `set_panel_border_color(app, node, color)`,
  `px(n)`, `pct(f)`, `header_row(&[...], &[...])`.
- Text wrapping: `bettertui_engine::text::wrap_text(text, width, WrapMode::Word)`
  returns `Vec<WrappedLine { byte_offset, byte_len, .. }>`; slice with
  `&text[off..off+len]`. Use for wrapped paragraphs and manual truncation.
- Syntax highlighting: `bettertui_engine::syntax` (`highlight_code(code, lang)`
  equivalent — inspect the module) for the code panes.

## App host (`crate::app`)

- `app.root()` — tree root; add your example root panel to it.
- `app.width()`, `app.height()`, `app.set_background_color(color)`,
  `app.set_terminal_title(title)`, `app.request_render()`,
  `app.layout_of(node) -> Option<LayoutResult>`, `app.engine()`.
- Key dispatch: the launcher forwards keys to the running example before
  checking `Escape` (returns to menu). Ctrl+C quits everywhere.
- Engine key vocabulary (`bettertui_engine::event_bus::Key`): `Character(ch)`,
  `Enter`, `Escape`, `Backspace`, `Delete`, `Tab`, `Space`, `ArrowUp/...`,
  `Home`, `End`, `PageUp`, `PageDown`, `F(u8)`, `Ctrl(ch)`; modifiers at
  `key.modifiers.{ctrl,shift,alt,meta}`.

## Style conventions (org rules)

- rustdoc only: `///` on items, `//!` module docs; NO inline `//` comments
  explaining logic.
- snake_case modules/functions, PascalCase types, SCREAMING_SNAKE_CASE consts.
- No external crates beyond `bettertui_engine` + `crossterm` (already deps).
- All structs with `new()` need `Default` (clippy enforces).
- Colors: match the TS example's palette via `Color::parse("#1a1b26")` etc.

## Fidelity targets

Keep the TS example's structure: same section numbering/titles, same layout
skeleton (rows/columns/sizes), same colors, same hint lines, same interactive
behavior (keys, selections, live updates). The TS debug keys (console toggle,
debug overlay, hit-grid dump) are launcher/dev-tool hooks without an engine
counterpart — do not port them. Image-based demos render procedural
(engine-generated) content through `HalfBlockPass` — note the deviation in the
module doc comment.
