use std::io::Read;
use std::path::PathBuf;
use std::sync::mpsc::{self, RecvTimeoutError};
use std::time::{Duration, Instant};

use bettertui_engine::pty::{PtyConfig, PtyProcess, PtySize};

fn binary_path() -> PathBuf {
    let path = PathBuf::from(env!("CARGO_BIN_EXE_layout_e2e"));
    assert!(path.exists(), "layout_e2e binary not found at {:?}", path);
    path
}

fn run_scenario(scenario: &str) -> Vec<u8> {
    let binary = binary_path();
    let config =
        PtyConfig::new(binary.to_str().unwrap()).with_args(vec![scenario.to_string()]).with_size(PtySize::new(80, 24));
    let mut process = PtyProcess::spawn(config).expect("failed to spawn layout_e2e PTY process");
    let mut reader = process.take_reader().expect("pty reader available");

    let (tx, rx) = mpsc::channel();
    let reader_thread = std::thread::spawn(move || {
        let mut buf = [0u8; 4096];
        loop {
            match reader.read(&mut buf) {
                Ok(0) | Err(_) => break,
                Ok(n) => {
                    if tx.send(buf[..n].to_vec()).is_err() {
                        break;
                    }
                }
            }
        }
    });

    let _ = process.wait();

    let mut output = Vec::new();
    let deadline = Instant::now() + Duration::from_secs(5);
    let mut idle_window = Duration::from_millis(250);
    loop {
        let remaining = deadline.saturating_duration_since(Instant::now());
        if remaining.is_zero() {
            break;
        }
        match rx.recv_timeout(remaining.min(idle_window)) {
            Ok(chunk) => {
                output.extend_from_slice(&chunk);
                idle_window = Duration::from_millis(100);
            }
            Err(RecvTimeoutError::Timeout | RecvTimeoutError::Disconnected) => break,
        }
    }

    let _ = process.kill();
    let _ = reader_thread.join();
    output
}

fn parse_scenario(scenario: &str) -> vt100::Screen {
    let output = run_scenario(scenario);
    let mut parser = vt100::Parser::new(24, 80, 0);
    parser.process(&output);
    parser.screen().clone()
}

#[test]
fn e2e_layout_basic_text() {
    let screen = parse_scenario("basic");
    let contents = screen.contents();
    assert!(contents.contains("Hello Layout E2E"), "basic: should contain text, got:\n{contents}");
    assert!(contents.starts_with("Hello Layout E2E"), "basic: text should start at row 0, got:\n{contents}");
}

#[test]
fn e2e_layout_flex_row() {
    let screen = parse_scenario("flex-row");
    let contents = screen.contents();
    assert!(contents.contains("Left"), "flex-row: should contain Left, got:\n{contents}");
    assert!(contents.contains("Right"), "flex-row: should contain Right, got:\n{contents}");
    let all: Vec<String> = screen.rows(0, 80).collect();
    assert!(
        all[0].contains("Left") && all[0].contains("Right"),
        "flex-row: Left and Right should be on row 0, got:\n{}",
        all[0]
    );
}

#[test]
fn e2e_layout_flex_column() {
    let screen = parse_scenario("flex-column");
    let all: Vec<String> = screen.rows(0, 80).collect();
    assert!(all.len() > 1, "flex-column: expected at least 2 rows, got {}", all.len());
    assert!(all[0].contains("Top"), "flex-column: row 0 should contain Top, got:\n{}", all[0]);
    assert!(all[1].contains("Bottom"), "flex-column: row 1 should contain Bottom, got:\n{}", all[1]);
}

#[test]
fn e2e_layout_styled_text() {
    let screen = parse_scenario("styled");
    let contents = screen.contents();
    assert!(contents.contains("Red"), "styled: should contain Red, got:\n{contents}");
    assert!(contents.contains("Green"), "styled: should contain Green, got:\n{contents}");
    assert!(contents.contains("Blue"), "styled: should contain Blue, got:\n{contents}");
    let red_col = contents.find("Red").unwrap_or(0) as u16;
    let green_col = contents.find("Green").unwrap_or(0) as u16;
    let blue_col = contents.find("Blue").unwrap_or(0) as u16;

    if let Some(cell) = screen.cell(0, red_col) {
        assert_eq!(
            cell.fgcolor(),
            vt100::Color::Idx(9),
            "Red should have bright red (idx 9) foreground at col {red_col}"
        );
    }
    if let Some(cell) = screen.cell(0, green_col) {
        assert_eq!(
            cell.fgcolor(),
            vt100::Color::Idx(10),
            "Green should have bright green (idx 10) foreground at col {green_col}"
        );
    }
    if let Some(cell) = screen.cell(0, blue_col) {
        assert_eq!(
            cell.fgcolor(),
            vt100::Color::Idx(12),
            "Blue should have bright blue (idx 12) foreground at col {blue_col}"
        );
    }
}

#[test]
fn e2e_layout_nested_padding() {
    let screen = parse_scenario("nested");
    let all: Vec<String> = screen.rows(0, 80).collect();
    assert!(all.len() > 2, "nested: expected at least 3 rows, got {}", all.len());
    assert!(
        all[2].contains("Indented"),
        "nested: row 2 should contain Indented (after top=2 padding), got:\n{}",
        all[2]
    );
    if let Some(cell) = screen.cell(2, 5) {
        assert_eq!(cell.contents(), "I", "nested: cell at (2,5) should be 'I', got {:?}", cell.contents());
    }
}

#[test]
fn e2e_layout_empty_frame() {
    let screen = parse_scenario("empty");
    let contents = screen.contents();
    let trimmed = contents.trim();
    assert!(trimmed.is_empty(), "empty: should be blank, got:\n{contents}");
}
