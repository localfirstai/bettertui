use std::io::Read;
use std::sync::mpsc::{self, RecvTimeoutError};
use std::time::{Duration, Instant};

use bettertui_engine::pty::{PtyConfig, PtyProcess, PtySize};

/// Reads all output emitted by a short-lived PTY process without blocking
/// indefinitely on Windows ConPTY after child exit.
fn read_pty_output(process: &mut PtyProcess, timeout: Duration) -> Vec<u8> {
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
    let deadline = Instant::now() + timeout;
    let mut idle_window = Duration::from_millis(300);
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

fn echo_config(text: &str, size: PtySize) -> PtyConfig {
    #[cfg(windows)]
    {
        PtyConfig::new("cmd").with_args(vec!["/C".to_string(), format!("echo {text}")]).with_size(size)
    }
    #[cfg(not(windows))]
    {
        PtyConfig::new("echo").with_args(vec![text.to_string()]).with_size(size)
    }
}

fn true_config(size: PtySize) -> PtyConfig {
    #[cfg(windows)]
    {
        PtyConfig::new("cmd").with_args(vec!["/C".to_string(), "exit 0".to_string()]).with_size(size)
    }
    #[cfg(not(windows))]
    {
        PtyConfig::new("true").with_size(size)
    }
}

fn colored_config(size: PtySize) -> PtyConfig {
    #[cfg(windows)]
    {
        PtyConfig::new("powershell")
            .with_args(vec![
                "-NoProfile".to_string(),
                "-Command".to_string(),
                "$e=[char]27; [Console]::Write(\"$e[31mRed$e[0m $e[32mGreen$e[0m\")".to_string(),
            ])
            .with_size(size)
    }
    #[cfg(not(windows))]
    {
        PtyConfig::new("printf")
            .with_args(vec!["\\033[31mRed\\033[0m \\033[32mGreen\\033[0m".to_string()])
            .with_size(size)
    }
}

#[test]
fn e2e_pty_spawn_echo_raw() {
    let mut process =
        PtyProcess::spawn(echo_config("Hello PTY", PtySize::new(80, 24))).expect("failed to spawn echo via PTY");

    let output = read_pty_output(&mut process, Duration::from_secs(5));
    assert!(!output.is_empty(), "PTY output should not be empty");

    let output_str = String::from_utf8_lossy(&output);
    assert!(output_str.contains("Hello PTY"), "raw output should contain echo text");
}

#[test]
fn e2e_pty_echo_parsed_with_vt100() {
    let mut process =
        PtyProcess::spawn(echo_config("Hello PTY", PtySize::new(80, 24))).expect("failed to spawn echo via PTY");

    let output = read_pty_output(&mut process, Duration::from_secs(5));

    let mut parser = vt100::Parser::new(24, 80, 0);
    parser.process(&output);

    let screen = parser.screen();
    let contents = screen.contents();
    assert!(
        contents.contains("Hello PTY"),
        "vt100-parsed screen should contain echo text\n--- raw output ---\n{:?}\n--- vt100 contents ---\n{}",
        String::from_utf8_lossy(&output),
        contents,
    );
}

#[test]
fn e2e_pty_ansi_color_parsed_with_vt100() {
    let mut process =
        PtyProcess::spawn(colored_config(PtySize::new(80, 24))).expect("failed to spawn colored output via PTY");

    let output = read_pty_output(&mut process, Duration::from_secs(5));

    let mut parser = vt100::Parser::new(24, 80, 0);
    parser.process(&output);

    let screen = parser.screen();
    let contents = screen.contents();

    assert!(
        contents.contains("Red"),
        "vt100 should parse ANSI red text\n--- raw ---\n{:?}\n--- parsed ---\n{}",
        String::from_utf8_lossy(&output),
        contents,
    );
    assert!(contents.contains("Green"), "vt100 should parse ANSI green text");

    let mut found_red = false;
    let mut found_green = false;
    for row in 0..24u16 {
        for col in 0..80u16 {
            if let Some(cell) = screen.cell(row, col) {
                if cell.contents() == "R" && cell.fgcolor() == vt100::Color::Idx(1) {
                    found_red = true;
                }
                if cell.contents() == "G" && cell.fgcolor() == vt100::Color::Idx(2) {
                    found_green = true;
                }
            }
        }
    }
    assert!(found_red, "Red text should have red foreground");
    assert!(found_green, "Green text should have green foreground");
}

#[test]
fn e2e_pty_resize() {
    let mut process = PtyProcess::spawn(echo_config("test", PtySize::new(40, 10))).expect("failed to spawn process");

    let initial = process.size();
    assert_eq!(initial.cols, 40);
    assert_eq!(initial.rows, 10);

    process.resize(PtySize::new(80, 24)).expect("resize should succeed");
    let resized = process.size();
    assert_eq!(resized.cols, 80);
    assert_eq!(resized.rows, 24);

    process.kill().ok();
}

#[test]
fn e2e_pty_process_lifecycle() {
    let mut process = PtyProcess::spawn(true_config(PtySize::new(80, 24))).expect("failed to spawn exit 0 command");

    let status = process.wait().expect("wait should succeed");
    assert_eq!(status, Some(0));
    assert!(!process.is_running(), "process should not be running after exit");
}
