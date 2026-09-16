//! Menu constants — Rust port of `exampleList.const.ts` + `constants/index.ts`.

mod theme;

pub use theme::{ComponentTheme, DEFAULT_THEME_MODE, ThemeMode, menu_theme, saha_dark, saha_light};

use crate::types::ExampleCategory;

pub const MENU_TERMINAL_TITLE: &str = "BetterTUI Examples";
pub const EXAMPLES_BOX_TITLE: &str = "Examples";
pub const EXAMPLES_INDENT: &str = "  ";

pub fn category_label(category: ExampleCategory) -> &'static str {
    category.label()
}
