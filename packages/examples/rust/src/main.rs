//! BetterTUI examples launcher — Rust port of the vanilla TypeScript
//! `ExampleSelector` (`src/index.ts`), written entirely against the core
//! engine crate.

use bettertui_examples::app::{App, Screen, is_ctrl_c};
use bettertui_examples::component_examples;
use bettertui_examples::constants::{
    DEFAULT_THEME_MODE, EXAMPLES_BOX_TITLE, EXAMPLES_INDENT, MENU_TERMINAL_TITLE, ThemeMode,
    menu_theme,
};
use bettertui_examples::examples as layout_examples;
use bettertui_examples::types::{
    ExampleApp, ExampleCategory, ExampleDefinition, ExampleSection, MenuFocusArea, MenuOption,
    MenuOptionValue,
};
use bettertui_examples::widgets::prelude::*;

use bettertui_engine::event_bus::Key;
use bettertui_engine::taffy::{FlexDirection, Sizing};
use bettertui_engine::text::TextAlign;
use bettertui_engine::tree::{NodeId, Overflow};

use bettertui_examples::app::KeyEvent;

static EXAMPLE_SECTIONS: &[ExampleSection] = &[
    ExampleSection {
        category: ExampleCategory::Components,
        examples: component_examples::ALL,
    },
    ExampleSection {
        category: ExampleCategory::LayoutAndComposition,
        examples: layout_examples::ALL,
    },
];

/// Flat list of every example in menu order.
fn all_examples() -> Vec<(ExampleCategory, &'static ExampleDefinition)> {
    let mut flat = Vec::new();
    for section in EXAMPLE_SECTIONS {
        for example in section.examples {
            flat.push((section.category, example));
        }
    }
    flat
}

/// Builds the menu rows for a filtered example list (TS `createMenuOptions`).
///
/// `flat_index_of(index_in_all_examples)` maps an all-examples position to a
/// menu row value.
fn create_menu_options(
    all: &[(ExampleCategory, &'static ExampleDefinition)],
    active: &[bool],
) -> Vec<MenuOption> {
    if active.iter().all(|flag| !flag) {
        return vec![MenuOption {
            name: "No matching examples".into(),
            description: "Try a broader filter or press Escape to clear it.".into(),
            value: MenuOptionValue::Message,
        }];
    }

    let mut options: Vec<MenuOption> = Vec::new();
    let mut should_insert_section_gap = false;

    let mut cursor = 0usize;
    for section in EXAMPLE_SECTIONS {
        let section_range = cursor..cursor + section.examples.len();
        cursor = section_range.end;

        let any = section_range.clone().any(|index| active[index]);
        if !any {
            continue;
        }

        if should_insert_section_gap {
            options.push(MenuOption::spacer());
        }
        should_insert_section_gap = true;

        options.push(MenuOption {
            name: section.category.label().to_uppercase(),
            description: String::new(),
            value: MenuOptionValue::Category(section.category),
        });
        options.push(MenuOption::spacer());

        for index in section_range {
            if !active[index] {
                continue;
            }
            let example = all[index].1;
            options.push(MenuOption {
                name: example.name.to_string(),
                description: format!("{EXAMPLES_INDENT}{}", example.description),
                value: MenuOptionValue::Example(index),
            });
        }
    }

    options
}

/// Case-insensitive haystack match (TS `matchesExample`).
fn matches_example(example: &ExampleDefinition, category: ExampleCategory, filter: &str) -> bool {
    let haystack = format!(
        "{}\n{}\n{}\n{}",
        category.label(),
        category.label(),
        example.name,
        example.description
    )
    .to_lowercase();
    haystack.contains(filter)
}

fn is_example_value(value: &MenuOptionValue) -> Option<usize> {
    match value {
        MenuOptionValue::Example(index) => Some(*index),
        _ => None,
    }
}

fn first_example_index(options: &[MenuOption]) -> Option<usize> {
    options
        .iter()
        .position(|option| is_example_value(&option.value).is_some())
}

fn example_index_by_name(options: &[MenuOption], name: &str) -> Option<usize> {
    options
        .iter()
        .position(|option| is_example_value(&option.value).is_some() && option.name == name)
}

/// Nearest selectable example row scanning in `direction` with optional wrap
/// (TS `findNearestExampleOptionIndex`).
fn nearest_example_index(
    options: &[MenuOption],
    start: isize,
    direction: isize,
    wrap: bool,
) -> Option<usize> {
    if options.is_empty() {
        return None;
    }

    let len = options.len() as isize;
    let mut index = start;

    for _ in 0..options.len() {
        if index < 0 || index >= len {
            if !wrap {
                return None;
            }
            index = if index < 0 { len - 1 } else { 0 };
        }

        if is_example_value(&options[index as usize].value).is_some() {
            return Some(index as usize);
        }

        index += direction;
    }

    None
}

struct ExampleSelector {
    theme_mode: ThemeMode,
    menu_container: NodeId,
    title: AsciiFontTitle,
    filter_box: NodeId,
    filter_input: InputField,
    select_box: NodeId,
    select_list: SelectList,
    instructions: NodeId,
    ttfd: TimeToFirstDrawText,
    not_implemented: Option<NodeId>,

    all: Vec<(ExampleCategory, &'static ExampleDefinition)>,
    options: Vec<MenuOption>,
    selected_example_name: Option<String>,
    menu_focus: MenuFocusArea,
    filter_text: String,
    in_menu: bool,
    current: Option<Box<dyn ExampleApp>>,
}

impl ExampleSelector {
    fn new(app: &mut App, theme_mode: ThemeMode) -> Self {
        app.set_terminal_title(MENU_TERMINAL_TITLE);
        let theme = menu_theme(theme_mode);
        app.set_background_color(theme.app_background);

        let root = app.root();

        let menu_container = create_panel(
            app,
            root,
            PanelOpts::new()
                .id("example-menu-container")
                .direction(FlexDirection::Column)
                .width(Sizing::Percent(1.0))
                .height(Sizing::Percent(1.0))
                .background(theme.app_background),
        );

        let title = AsciiFontTitle::new(
            app,
            menu_container,
            AsciiFontOpts {
                text: "BETTERTUI EXAMPLES".into(),
                font: "tiny".into(),
                color: theme.title,
                margin_top: 1,
                margin_bottom: 1,
            },
        );

        let filter_box = create_panel(
            app,
            menu_container,
            PanelOpts::new()
                .id("example-index-filter-box")
                .direction(FlexDirection::Column)
                .height(px(3))
                .margin_left(2)
                .margin_right(2)
                .margin_bottom(1)
                .shrink(0.0)
                .border(BorderOpts::new(theme.border)),
        );

        let filter_input = InputField::new(
            app,
            filter_box,
            InputOpts {
                id: "example-index-filter-input",
                placeholder: "Filter examples...".into(),
                placeholder_color: theme.input_placeholder,
                text_color: theme.input_text,
                focused_text_color: theme.input_focused_text,
                cursor_color: theme.input_cursor,
                show_cursor: true,
                mask: None,
                max_length: None,
                width: Some(Sizing::Percent(1.0)),
                height: 1,
            },
        );

        let select_box = create_panel(
            app,
            menu_container,
            PanelOpts::new()
                .id("example-selector-box")
                .direction(FlexDirection::Column)
                .margin_left(2)
                .margin_right(2)
                .margin_bottom(1)
                .grow(1.0)
                .shrink(1.0)
                .min_height(0)
                .overflow(Overflow::Hidden)
                .border(
                    BorderOpts::new(theme.border)
                        .focused_color(theme.focused_border)
                        .title(format!(" {EXAMPLES_BOX_TITLE} "))
                        .title_align(TextAlign::Center),
                ),
        );

        let all = all_examples();
        let selected_example_name = all.first().map(|(_, example)| example.name.to_string());

        let select_colors = select_colors_for(theme_mode);

        let visible_rows = select_rows_for(app, &title);
        let select_list = SelectList::new(
            app,
            select_box,
            SelectOpts {
                id: "example-selector",
                options: Vec::new(),
                selected_index: 0,
                visible_rows,
                show_description: true,
                show_scroll_indicator: true,
                wrap_selection: false,
                fast_scroll_step: 5,
                colors: select_colors,
            },
        );

        let ttfd = TimeToFirstDrawText::new(app, menu_container, theme.instructions);
        let instructions = create_text(
            app,
            menu_container,
            &TextOpts::new(
                "Tab/Esc switch focus | Type in filter | ↑↓/j/k list | Enter run | / filter | ctrl+c quit",
            )
            .height(1)
            .shrink(0.0)
            .margin_bottom(1)
            .fg(theme.instructions),
        );

        let mut selector = Self {
            theme_mode,
            menu_container,
            title,
            filter_box,
            filter_input,
            select_box,
            select_list,
            instructions,
            ttfd,
            not_implemented: None,
            all,
            options: Vec::new(),
            selected_example_name,
            menu_focus: MenuFocusArea::Filter,
            filter_text: String::new(),
            in_menu: true,
            current: None,
        };

        selector.rebuild_options();
        selector.update_select_options(app);
        selector.set_menu_focus(app, MenuFocusArea::Filter);
        selector.apply_theme(app, theme_mode);
        selector
    }

    fn examples_box_title(&self, active: usize) -> String {
        let is_filtered = !self.filter_text.trim().is_empty();
        if !is_filtered || active > 0 {
            format!(" {EXAMPLES_BOX_TITLE} ")
        } else {
            format!(" {EXAMPLES_BOX_TITLE} (No Matches) ")
        }
    }

    /// Rebuilds the menu rows from the current filter text
    /// (TS `filterExamples`).
    fn rebuild_options(&mut self) {
        let filter = self.filter_text.to_lowercase();
        let trimmed = filter.trim();
        let is_filtered = !trimmed.is_empty();

        let mut active = Vec::with_capacity(self.all.len());
        for (category, example) in &self.all {
            active.push(!is_filtered || matches_example(example, *category, trimmed));
        }
        self.options = create_menu_options(&self.all, &active);
    }

    /// Pushes the current menu rows into the select widget, preserving the
    /// selected example by name (TS `updateSelectOptions`).
    fn update_select_options(&mut self, app: &mut App) {
        let active = self
            .options
            .iter()
            .filter(|o| is_example_value(&o.value).is_some())
            .count();
        app.engine()
            .set_text(self.select_box, self.examples_box_title(active));

        let select_options: Vec<SelectOption> = self
            .options
            .iter()
            .map(|option| {
                SelectOption::new(
                    option.name.clone(),
                    option.description.clone(),
                    String::new(),
                )
            })
            .collect();
        self.select_list.set_options(app, select_options);

        let restore = self
            .selected_example_name
            .clone()
            .and_then(|name| example_index_by_name(&self.options, &name))
            .or_else(|| first_example_index(&self.options));

        if let Some(index) = restore {
            self.select_list.set_selected_index(app, index);
            self.sync_selected_name();
        }
    }

    fn set_menu_focus(&mut self, app: &mut App, area: MenuFocusArea) {
        self.menu_focus = area;
        match area {
            MenuFocusArea::Filter => {
                self.select_list.blur(app);
                self.filter_input.focus(app);
            }
            MenuFocusArea::List => {
                self.filter_input.blur(app);
                self.select_list.focus(app);
            }
        }
        self.update_focus_styles(app);
    }

    fn update_focus_styles(&mut self, app: &mut App) {
        let theme = menu_theme(self.theme_mode);
        let filter_border = if self.menu_focus == MenuFocusArea::Filter {
            theme.focused_border
        } else {
            theme.border
        };
        let list_border = if self.menu_focus == MenuFocusArea::List {
            theme.focused_border
        } else {
            theme.border
        };
        set_panel_border_color(app, self.filter_box, filter_border);
        set_panel_border_color(app, self.select_box, list_border);
    }

    fn apply_theme(&mut self, app: &mut App, mode: ThemeMode) {
        self.theme_mode = mode;
        let theme = menu_theme(mode);
        app.set_background_color(theme.app_background);
        self.title.set_color(app, theme.title);
        let mut style = bettertui_engine::tree::Style::new();
        style.fg = Some(theme.instructions);
        app.engine().set_style(self.instructions, style);
        self.ttfd.set_color(app, theme.instructions);
        self.select_list.set_colors(app, select_colors_for(mode));
        self.update_focus_styles(app);
        app.request_render();
    }

    fn move_selection(&mut self, app: &mut App, direction: isize, steps: usize) {
        if self.options.is_empty() {
            return;
        }
        let mut current = self.select_list.selected_index() as isize;
        for _ in 0..steps {
            match nearest_example_index(&self.options, current + direction, direction, false) {
                Some(next) => current = next as isize,
                None => break,
            }
        }
        self.select_list
            .set_selected_index(app, current.max(0) as usize);
        self.sync_selected_name();
    }

    fn sync_selected_name(&mut self) {
        let index = self.select_list.selected_index();
        if let Some(option) = self.options.get(index)
            && let Some(flat_index) = is_example_value(&option.value)
        {
            self.selected_example_name = Some(self.all[flat_index].1.name.to_string());
        }
    }

    fn sync_select_height(&mut self, app: &mut App) {
        let rows = select_rows_for(app, &self.title);
        self.select_list.set_visible_rows(app, rows);
    }

    fn activate(&mut self, app: &mut App, row_index: usize) {
        let target = self
            .options
            .get(row_index)
            .and_then(|option| is_example_value(&option.value));
        match target {
            Some(flat_index) => self.run_selected(app, flat_index),
            None => self.focus_nearest(app, row_index, 1),
        }
    }

    fn focus_nearest(&mut self, app: &mut App, start: usize, direction: isize) {
        let wrap = false;
        if let Some(next) =
            nearest_example_index(&self.options, start as isize + direction, direction, wrap)
        {
            self.select_list.set_selected_index(app, next);
            self.sync_selected_name();
            return;
        }
        if let Some(fallback) =
            nearest_example_index(&self.options, start as isize - direction, -direction, wrap)
        {
            self.select_list.set_selected_index(app, fallback);
            self.sync_selected_name();
        }
    }

    fn run_selected(&mut self, app: &mut App, flat_index: usize) {
        self.in_menu = false;
        set_visible(app, self.menu_container, false);
        self.filter_input.blur(app);
        self.select_list.blur(app);

        let definition = self.all[flat_index].1;
        let mut example = (definition.create)();
        example.run(app);
        self.current = Some(example);
        app.request_render();
    }

    fn clear_filter(&mut self, app: &mut App) {
        if self.filter_text.is_empty() {
            return;
        }
        self.filter_text.clear();
        self.filter_input.clear(app);
        self.rebuild_options();
        self.update_select_options(app);
    }

    fn return_to_menu(&mut self, app: &mut App) {
        if let Some(mut current) = self.current.take() {
            current.destroy(app);
        }
        if let Some(node) = self.not_implemented.take() {
            app.engine().remove_node(node);
        }
        self.in_menu = true;
        app.set_terminal_title(MENU_TERMINAL_TITLE);
        set_visible(app, self.menu_container, true);
        self.clear_filter(app);
        self.set_menu_focus(app, MenuFocusArea::Filter);
        app.set_background_color(menu_theme(self.theme_mode).app_background);
        app.request_render();
    }

    fn printable_char(key: &KeyEvent) -> Option<char> {
        if key.modifiers.ctrl || key.modifiers.alt || key.modifiers.meta {
            return None;
        }
        match key.key {
            Key::Character(ch) => Some(ch),
            Key::Space => Some(' '),
            _ => None,
        }
    }
}

impl Screen for ExampleSelector {
    fn on_key(&mut self, app: &mut App, key: KeyEvent) {
        if is_ctrl_c(&key) {
            if let Some(mut current) = self.current.take() {
                current.destroy(app);
            }
            app.quit();
            return;
        }

        if !self.in_menu {
            let consumed = self
                .current
                .as_mut()
                .is_some_and(|current| current.on_key(app, key.clone()));
            if !consumed && key.key == Key::Escape {
                self.return_to_menu(app);
            }
            return;
        }

        match key.key {
            Key::Tab | Key::Escape => {
                let next = if self.menu_focus == MenuFocusArea::Filter {
                    MenuFocusArea::List
                } else {
                    MenuFocusArea::Filter
                };
                self.set_menu_focus(app, next);
                return;
            }
            _ => {}
        }

        if self.menu_focus == MenuFocusArea::List {
            if Self::printable_char(&key) == Some('/') {
                self.set_menu_focus(app, MenuFocusArea::Filter);
                return;
            }

            if self.select_list.on_key(app, key.clone()) {
                if let Some(activated) = self.select_list.take_activated() {
                    self.activate(app, activated);
                }
                return;
            }

            match key.key {
                Key::Character('j') => self.move_selection(app, 1, 1),
                Key::Character('k') => self.move_selection(app, -1, 1),
                _ => {}
            }
            return;
        }

        if self.filter_input.on_key(app, key.clone()) {
            let new_text = self.filter_input.value().to_string();
            if new_text != self.filter_text {
                self.filter_text = new_text;
                self.rebuild_options();
                self.update_select_options(app);
            }
            return;
        }

        match key.key {
            Key::ArrowUp => self.move_selection(app, -1, usize::from(key.modifiers.shift) * 5 + 1),
            Key::ArrowDown => self.move_selection(app, 1, usize::from(key.modifiers.shift) * 5 + 1),
            Key::Enter => {
                let index = self.select_list.selected_index();
                self.activate(app, index);
            }
            _ => {}
        }
    }

    fn on_resize(&mut self, app: &mut App, _width: u16, _height: u16) {
        self.sync_select_height(app);
        app.request_render();
    }

    fn on_tick(&mut self, app: &mut App) {
        self.ttfd.update(app);
        if let Some(current) = self.current.as_mut() {
            current.on_tick(app);
        }
    }
}

fn select_colors_for(mode: ThemeMode) -> SelectColors {
    let theme = menu_theme(mode);
    SelectColors {
        text: theme.select_text,
        focused_text: theme.select_text,
        selected_text: theme.select_selected_text,
        selected_background: theme.select_selected_background,
        description: theme.select_description,
        selected_description: theme.select_selected_description,
        scroll_track: theme.border,
        scroll_thumb: theme.instructions,
    }
}

/// Content rows available for the select list once the header/footer chrome
/// is accounted for (TS `syncSelectHeight` formula).
fn select_rows_for(app: &App, title: &AsciiFontTitle) -> usize {
    let title_h = title.estimated_height();
    app.height().saturating_sub(title_h + 3 + 3 + 3).max(1) as usize
}

fn main() {
    let args: Vec<String> = std::env::args().collect();
    let theme_mode = if args.iter().any(|arg| arg == "--light") {
        ThemeMode::Light
    } else {
        DEFAULT_THEME_MODE
    };

    let mut app = match App::new() {
        Ok(app) => app,
        Err(err) => {
            eprintln!("failed to initialise terminal: {err}");
            std::process::exit(1);
        }
    };

    let mut selector = ExampleSelector::new(&mut app, theme_mode);
    let code = app.run_loop(&mut selector);
    if let Some(mut current) = selector.current.take() {
        current.destroy(&mut app);
    }
    app.shutdown();
    if code != 0 {
        std::process::exit(code);
    }
}
