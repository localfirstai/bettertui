//! BetterTUI core-engine Rust examples.
//!
//! A 1:1 Rust mirror of the vanilla TypeScript examples package: the example
//! launcher plus 18 standalone examples, written entirely against the
//! [`bettertui_engine`] core crate (no framework layer).

pub mod app;
pub mod component_examples;
pub mod constants;
pub mod examples;
pub mod rich;
pub mod types;
pub mod widgets;

pub mod prelude {
    pub use crate::app::{App, Screen};
    pub use crate::constants::{
        DEFAULT_THEME_MODE, EXAMPLES_BOX_TITLE, EXAMPLES_INDENT, MENU_TERMINAL_TITLE,
    };
    pub use crate::types::{ExampleCategory, ExampleDefinition, ExampleSection};
    pub use crate::widgets::prelude::*;
    pub use bettertui_engine::event_bus::{Key, KeyEvent, Modifiers};
    pub use bettertui_engine::taffy::{
        AlignItems, AlignSelf, FlexDirection, FlexWrap, JustifyContent, Position, RectValues,
        Sizing,
    };
    pub use bettertui_engine::text::TextAlign;
    pub use bettertui_engine::tree::{BorderStyle, Color, NamedColor, Overflow};
}

use crate::app::Screen;
use crate::types::ExampleApp;
use prelude::*;

/// Bridges an [`ExampleApp`] into the app event loop.
struct StandaloneScreen<'a> {
    example: &'a mut dyn ExampleApp,
}

impl Screen for StandaloneScreen<'_> {
    fn on_key(&mut self, app: &mut App, key: KeyEvent) {
        if crate::app::is_ctrl_c(&key) {
            app.quit();
            return;
        }
        self.example.on_key(app, key);
    }

    fn on_resize(&mut self, _app: &mut App, _width: u16, _height: u16) {}

    fn on_tick(&mut self, app: &mut App) {
        self.example.on_tick(app);
    }
}

/// Boots a single example as its own process: raw mode, run, event loop,
/// Ctrl+C to exit. Mirrors the `import.meta.main` guard of the TS examples.
pub fn run_standalone(example: &mut dyn ExampleApp) {
    let mut app = match App::new() {
        Ok(app) => app,
        Err(err) => {
            eprintln!("failed to initialise terminal: {err}");
            std::process::exit(1);
        }
    };

    example.run(&mut app);

    let mut adapter = StandaloneScreen { example };
    let exit_code = app.run_loop(&mut adapter);
    example.destroy(&mut app);
    app.shutdown();

    if exit_code != 0 {
        std::process::exit(exit_code);
    }
}
