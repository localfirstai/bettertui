//! Saha theme system — Rust port of `theme.ts`.
//!
//! Two handcrafted themes — `saha-light` and `saha-dark` — built on the Saha
//! brand's signature green palette (`#27AD60` / `#007B5A`), expressed with
//! engine [`Color`] values.

use bettertui_engine::tree::Color;

/// Theme mode selector.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum ThemeMode {
    Dark,
    Light,
}

fn hex(hex: &str) -> Color {
    Color::parse(hex).unwrap_or_default()
}

/// Semantic component colors used by the launcher and examples.
#[derive(Debug, Clone, Copy)]
pub struct ComponentTheme {
    pub app_background: Color,
    pub title: Color,
    pub border: Color,
    pub focused_border: Color,
    pub input_text: Color,
    pub input_focused_text: Color,
    pub input_placeholder: Color,
    pub input_cursor: Color,
    pub select_selected_background: Color,
    pub select_text: Color,
    pub select_selected_text: Color,
    pub select_description: Color,
    pub select_selected_description: Color,
    pub instructions: Color,
    pub not_implemented: Color,
}

/// Saha dark theme — "Midnight Ink": cool neutral background, brand green
/// reserved for the interactive 10% layer.
pub fn saha_dark() -> ComponentTheme {
    ComponentTheme {
        app_background: hex("#0D1117"),
        title: hex("#E6EDF3"),
        border: hex("#30363D"),
        focused_border: hex("#27AD60"),
        input_text: hex("#E6EDF3"),
        input_focused_text: hex("#E6EDF3"),
        input_placeholder: hex("#848D97"),
        input_cursor: hex("#27AD60"),
        select_selected_background: hex("#0D2B1E"),
        select_text: hex("#E6EDF3"),
        select_selected_text: hex("#27AD60"),
        select_description: hex("#848D97"),
        select_selected_description: hex("#848D97"),
        instructions: hex("#848D97"),
        not_implemented: hex("#D29922"),
    }
}

/// Saha light theme — brand green on clean white and lavender surfaces.
pub fn saha_light() -> ComponentTheme {
    ComponentTheme {
        app_background: hex("#FFFFFF"),
        title: hex("#293142"),
        border: hex("#D4D4D4"),
        focused_border: hex("#27AD60"),
        input_text: hex("#293142"),
        input_focused_text: hex("#293142"),
        input_placeholder: hex("#6B7280"),
        input_cursor: hex("#27AD60"),
        select_selected_background: hex("#27AD60"),
        select_text: hex("#293142"),
        select_selected_text: hex("#FFFFFF"),
        select_description: hex("#6B7280"),
        select_selected_description: hex("#0D2B1E"),
        instructions: hex("#6B7280"),
        not_implemented: hex("#C99D00"),
    }
}

/// Menu theme for a mode.
pub fn menu_theme(mode: ThemeMode) -> ComponentTheme {
    match mode {
        ThemeMode::Dark => saha_dark(),
        ThemeMode::Light => saha_light(),
    }
}

/// Default theme mode.
pub const DEFAULT_THEME_MODE: ThemeMode = ThemeMode::Dark;
