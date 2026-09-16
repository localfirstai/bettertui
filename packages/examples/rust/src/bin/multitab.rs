//! Standalone example binary (TS `import.meta.main` counterpart).

fn main() {
    bettertui_examples::run_standalone(bettertui_examples::examples::multitab::create().as_mut());
}
