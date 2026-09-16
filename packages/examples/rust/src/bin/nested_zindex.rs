//! Standalone example binary (TS `import.meta.main` counterpart).

fn main() {
    bettertui_examples::run_standalone(
        bettertui_examples::examples::nested_zindex::create().as_mut(),
    );
}
