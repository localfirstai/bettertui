//! Example registry types — Rust port of `exampleList.types.ts`.

use crate::app::{App, KeyEvent};

/// Categories shown as section headers in the example menu.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum ExampleCategory {
    Components,
    LayoutAndComposition,
}

impl ExampleCategory {
    pub const ALL: [Self; 2] = [Self::Components, Self::LayoutAndComposition];

    pub fn label(self) -> &'static str {
        match self {
            Self::Components => "Components",
            Self::LayoutAndComposition => "Layout & Composition",
        }
    }
}

/// A runnable example. Each example is a stateful object created through its
/// [`ExampleDefinition::create`] factory so the launcher can run and tear it
/// down repeatedly, mirroring the TS `run(renderer)` / `destroy(renderer)`
/// pair.
pub trait ExampleApp {
    /// Builds the example UI inside the app's tree.
    fn run(&mut self, app: &mut App);

    /// Removes the example UI from the app's tree.
    fn destroy(&mut self, app: &mut App);

    /// Handles a key event while the example is on screen. Returns `true`
    /// when the key was consumed; unconsumed `Escape` returns to the menu.
    fn on_key(&mut self, _app: &mut App, _key: KeyEvent) -> bool {
        false
    }

    /// Advances per-frame animation at the app tick rate (~30 fps).
    fn on_tick(&mut self, _app: &mut App) {}
}

/// Convenience alias for the factory function stored in an [`ExampleDefinition`].
pub type ExampleFactory = fn() -> Box<dyn ExampleApp>;

/// Static menu entry for one example.
pub struct ExampleDefinition {
    pub name: &'static str,
    pub description: &'static str,
    pub create: ExampleFactory,
}

/// A group of examples rendered as one menu section.
pub struct ExampleSection {
    pub category: ExampleCategory,
    pub examples: &'static [ExampleDefinition],
}

/// One selectable row of the launcher menu.
#[derive(Clone)]
pub enum MenuOptionValue {
    /// Section header row.
    Category(ExampleCategory),
    /// Blank separator row.
    Spacer,
    /// Placeholder row shown when the filter matches nothing.
    Message,
    /// A runnable example, referenced by index into the flat example list.
    Example(usize),
}

/// A menu row: display name, description line and typed value.
pub struct MenuOption {
    pub name: String,
    pub description: String,
    pub value: MenuOptionValue,
}

impl MenuOption {
    pub fn spacer() -> Self {
        Self {
            name: String::new(),
            description: String::new(),
            value: MenuOptionValue::Spacer,
        }
    }
}

/// Which half of the launcher currently has keyboard focus.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum MenuFocusArea {
    Filter,
    List,
}
