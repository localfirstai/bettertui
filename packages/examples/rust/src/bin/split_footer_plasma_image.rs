//! Standalone example binary (TS `import.meta.main` counterpart).

fn main() {
    bettertui_examples::run_standalone(
        bettertui_examples::examples::split_footer_plasma_image::create().as_mut(),
    );
}
