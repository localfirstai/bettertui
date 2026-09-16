//! Standalone example binary (TS `import.meta.main` counterpart).

fn main() {
    bettertui_examples::run_standalone(
        bettertui_examples::examples::relative_positioning::create().as_mut(),
    );
}
