//! Standalone example binary (TS `import.meta.main` counterpart).

fn main() {
    bettertui_examples::run_standalone(
        bettertui_examples::component_examples::tab_select_example::create().as_mut(),
    );
}
