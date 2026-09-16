//! Launcher interaction suite — real key events against the real launcher
//! binary through a PTY. Rust port of the vanilla-ts `e2e/interactions.e2e.ts`
//! launcher flows: menu render, filter typing, run example, Esc back.

mod e2e_harness;

use e2e_harness::{Terminal, bin_path};
use std::time::Duration;

const LAUNCHER: &str = "bettertui-examples";

#[test]
fn e2e_launcher_menu_renders() {
    let mut term = Terminal::spawn(&bin_path(LAUNCHER), 30, 100);
    let rendered = term.wait_for_text("Filter examples", Duration::from_secs(20));
    let text = term.screen(200);
    assert!(rendered, "launcher menu did not render the filter input");
    assert!(
        text.contains("COMPONENTS"),
        "menu missing the COMPONENTS section:\n{text}"
    );
    assert!(
        text.contains("Box"),
        "menu missing the Box example entry:\n{text}"
    );
    term.send_ctrl_c_and_wait(Duration::from_secs(10));
}

#[test]
fn e2e_launcher_tab_focuses_list_and_enter_runs_example() {
    let mut term = Terminal::spawn(&bin_path(LAUNCHER), 30, 100);
    assert!(term.wait_for_text("Filter examples", Duration::from_secs(20)));

    term.write(b"\t");
    term.screen(400);
    term.write(b"\r");
    assert!(term.wait_for_text("Box Component", Duration::from_secs(10)));
    let text = term.screen(200);
    assert!(
        !text.contains("COMPONENTS"),
        "menu should be hidden while an example runs:\n{text}"
    );

    term.write(b"\x1b");
    assert!(
        term.wait_for_text("COMPONENTS", Duration::from_secs(5)),
        "Esc did not return to the menu"
    );
    term.send_ctrl_c_and_wait(Duration::from_secs(10));
}

#[test]
fn e2e_launcher_filter_narrows_and_runs_slider() {
    let mut term = Terminal::spawn(&bin_path(LAUNCHER), 30, 100);
    assert!(term.wait_for_text("Filter examples", Duration::from_secs(20)));

    for key in b"slider" {
        term.write(&[*key]);
        std::thread::sleep(Duration::from_millis(60));
    }
    term.screen(400);
    term.write(b"\r");
    assert!(
        term.wait_for_text("Volume", Duration::from_secs(10)),
        "filtered selection did not run the slider example"
    );
    let text = term.screen(200);
    assert!(
        text.contains("Volume") || text.contains("Brightness"),
        "slider demo content missing:\n{text}"
    );

    term.write(b"\x1b");
    assert!(term.wait_for_text("Filter examples", Duration::from_secs(5)));
    term.send_ctrl_c_and_wait(Duration::from_secs(10));
}

#[test]
fn e2e_launcher_ctrl_c_quits() {
    let mut term = Terminal::spawn(&bin_path(LAUNCHER), 30, 100);
    assert!(term.wait_for_text("Filter examples", Duration::from_secs(20)));
    let code = term.send_ctrl_c_and_wait(Duration::from_secs(10));
    assert_eq!(code, Some(0), "launcher did not exit 0 on Ctrl+C");
}
