//! Launcher interaction suite — real key events against the real launcher
//! binary through a PTY. Rust port of the vanilla-ts `e2e/interactions.e2e.ts`
//! launcher flows: menu render, filter typing, run example, Esc back.

mod e2e_harness;

use e2e_harness::Terminal;
use std::time::Duration;

const LAUNCHER_BIN: &str = env!("CARGO_BIN_EXE_bettertui-examples");

#[test]
fn e2e_launcher_menu_renders() {
    let mut term = Terminal::spawn(LAUNCHER_BIN, 30, 100);
    assert!(
        term.wait_for_text("Filter examples", Duration::from_secs(20)),
        "launcher menu did not render filter input (artifact: {})",
        term.capture_artifact("launcher_menu_renders")
    );
    assert!(
        term.wait_for_text("COMPONENTS", Duration::from_secs(5)),
        "menu missing the COMPONENTS section:\n{}",
        term.text()
    );
    assert!(
        term.wait_for_text("Box", Duration::from_secs(5)),
        "menu missing the Box example entry:\n{}",
        term.text()
    );
    assert_eq!(
        term.send_ctrl_c_and_wait(Duration::from_secs(10)),
        Some(0),
        "launcher did not exit 0 on Ctrl+C"
    );
}

#[test]
fn e2e_launcher_tab_focuses_list_and_enter_runs_example() {
    let mut term = Terminal::spawn(LAUNCHER_BIN, 30, 100);
    assert!(term.wait_for_text("Filter examples", Duration::from_secs(20)));

    term.write(b"\t");
    term.write(b"\r");
    assert!(
        term.wait_for_text("Box Component", Duration::from_secs(10)),
        "Tab + Enter did not launch Box Component (artifact: {})",
        term.capture_artifact("launcher_tab_enter")
    );
    assert!(
        term.wait_until(Duration::from_secs(5), |screen| !screen
            .contains("COMPONENTS")),
        "menu should be hidden while an example runs:\n{}",
        term.text()
    );

    term.write(b"\x1b");
    assert!(
        term.wait_for_text("COMPONENTS", Duration::from_secs(5)),
        "Esc did not return to the menu:\n{}",
        term.text()
    );
    assert_eq!(
        term.send_ctrl_c_and_wait(Duration::from_secs(10)),
        Some(0),
        "launcher did not exit 0 on Ctrl+C"
    );
}

#[test]
fn e2e_launcher_filter_narrows_and_runs_slider() {
    let mut term = Terminal::spawn(LAUNCHER_BIN, 30, 100);
    assert!(term.wait_for_text("Filter examples", Duration::from_secs(20)));

    term.write(b"slider");
    assert!(
        term.wait_until(Duration::from_secs(5), |screen| {
            screen.contains("slider") && !screen.contains("Box Component")
        }),
        "filter did not narrow list for `slider` (artifact: {}):\n{}",
        term.capture_artifact("launcher_filter_slider"),
        term.text()
    );

    term.write(b"\r");
    assert!(
        term.wait_for_text("Volume", Duration::from_secs(10)),
        "filtered selection did not run the slider example (artifact: {}):\n{}",
        term.capture_artifact("launcher_run_slider"),
        term.text()
    );

    term.write(b"\x1b");
    assert!(term.wait_for_text("Filter examples", Duration::from_secs(5)));
    assert_eq!(
        term.send_ctrl_c_and_wait(Duration::from_secs(10)),
        Some(0),
        "launcher did not exit 0 on Ctrl+C"
    );
}

#[test]
fn e2e_launcher_ctrl_c_quits() {
    let mut term = Terminal::spawn(LAUNCHER_BIN, 30, 100);
    assert!(term.wait_for_text("Filter examples", Duration::from_secs(20)));
    let code = term.send_ctrl_c_and_wait(Duration::from_secs(10));
    assert_eq!(code, Some(0), "launcher did not exit 0 on Ctrl+C");
}
