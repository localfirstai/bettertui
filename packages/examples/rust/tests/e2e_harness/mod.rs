//! Cross-platform black-box PTY test harness for the Rust example binaries.
//!
//! Spawns real binaries in a pseudo-terminal via `portable-pty`, drains output
//! on a background reader thread into an `mpsc` channel (avoiding Unix-only
//! `poll(2)` calls), feeds the stream through `vt100::Parser`, and retains the
//! raw byte transcript so failure artifacts capture both raw ANSI and decoded
//! screen text.

#![allow(dead_code)]

use std::io::{Read, Write};
use std::sync::mpsc::{self, Receiver, RecvTimeoutError};
use std::thread::JoinHandle;
use std::time::{Duration, Instant};

use portable_pty::{CommandBuilder, PtySize, native_pty_system};
use vt100::Parser;

/// A running example inside a pseudo-terminal plus its emulated screen.
pub struct Terminal {
    pub writer: Box<dyn Write + Send>,
    pub master: Box<dyn portable_pty::MasterPty + Send>,
    pub child: Box<dyn portable_pty::Child + Send + Sync>,
    rx: Receiver<Vec<u8>>,
    _reader_thread: JoinHandle<()>,
    parser: Parser,
    raw_log: Vec<u8>,
    rows: u16,
    cols: u16,
}

/// Waits for the child process to exit and returns its exit code.
pub fn wait_exit_code(
    child: &mut Box<dyn portable_pty::Child + Send + Sync>,
    timeout: Duration,
) -> Option<i32> {
    let deadline = Instant::now() + timeout;
    while Instant::now() < deadline {
        match child.try_wait() {
            Ok(Some(status)) => {
                return Some(i32::try_from(status.exit_code()).unwrap_or(0));
            }
            Ok(None) => std::thread::sleep(Duration::from_millis(25)),
            Err(_) => return None,
        }
    }
    None
}

impl Terminal {
    /// Spawns `binary` in a PTY of the given size.
    pub fn spawn(binary: &str, rows: u16, cols: u16) -> Self {
        let pty_system = native_pty_system();
        let pair = pty_system
            .openpty(PtySize {
                rows,
                cols,
                pixel_width: 0,
                pixel_height: 0,
            })
            .expect("open pty");

        let mut cmd = CommandBuilder::new(binary);
        cmd.env("TERM", "xterm-256color");
        cmd.env("COLORTERM", "truecolor");
        cmd.cwd(env!("CARGO_MANIFEST_DIR"));

        let child = pair.slave.spawn_command(cmd).expect("spawn example");
        drop(pair.slave);

        let writer = pair.master.take_writer().expect("pty writer");
        let mut reader = pair.master.try_clone_reader().expect("pty reader");
        let (tx, rx) = mpsc::channel();

        let reader_thread = std::thread::spawn(move || {
            let mut chunk = [0u8; 65536];
            loop {
                match reader.read(&mut chunk) {
                    Ok(0) | Err(_) => break,
                    Ok(n) => {
                        if tx.send(chunk[..n].to_vec()).is_err() {
                            break;
                        }
                    }
                }
            }
        });

        Self {
            writer,
            master: pair.master,
            child,
            rx,
            _reader_thread: reader_thread,
            parser: Parser::new(rows, cols, 0),
            raw_log: Vec::new(),
            rows,
            cols,
        }
    }

    /// Writes raw key bytes to the terminal (e.g. `b"\r"`, `b"\x1b"`, `b"\x03"`).
    pub fn write(&mut self, keys: &[u8]) {
        self.writer.write_all(keys).expect("write keys");
        self.writer.flush().expect("flush keys");
    }

    /// Drains buffered PTY output into the emulator, waiting up to `millis` for
    /// incoming bytes before returning.
    pub fn pump(&mut self, millis: u64) {
        let deadline = Instant::now() + Duration::from_millis(millis);
        loop {
            let remaining = deadline.saturating_duration_since(Instant::now());
            if remaining.is_zero() {
                break;
            }
            match self.rx.recv_timeout(remaining) {
                Ok(chunk) => {
                    self.raw_log.extend_from_slice(&chunk);
                    self.parser.process(&chunk);
                    while let Ok(more) = self.rx.try_recv() {
                        self.raw_log.extend_from_slice(&more);
                        self.parser.process(&more);
                    }
                }
                Err(RecvTimeoutError::Timeout | RecvTimeoutError::Disconnected) => break,
            }
        }
    }

    /// Advances the emulator by `millis` and returns the visible screen text
    /// (rows joined with `\n`, trailing spaces stripped).
    pub fn screen(&mut self, millis: u64) -> String {
        self.pump(millis);
        self.text()
    }

    /// Current visible screen text.
    pub fn text(&self) -> String {
        let screen = self.parser.screen();
        let mut out = String::new();
        for row in 0..self.rows {
            for col in 0..self.cols {
                let cell = screen.cell(row, col).unwrap();
                out.push(cell.contents().chars().next().unwrap_or(' '));
            }
            out.push('\n');
        }
        out.lines()
            .map(|line| line.trim_end())
            .collect::<Vec<_>>()
            .join("\n")
    }

    /// Polls until `predicate` matches the decoded screen text or `timeout` elapses.
    pub fn wait_until<F>(&mut self, timeout: Duration, mut predicate: F) -> bool
    where
        F: FnMut(&str) -> bool,
    {
        let deadline = Instant::now() + timeout;
        loop {
            if predicate(&self.text()) {
                return true;
            }
            let remaining = deadline.saturating_duration_since(Instant::now());
            if remaining.is_zero() {
                return false;
            }
            let slice = remaining.min(Duration::from_millis(50));
            match self.rx.recv_timeout(slice) {
                Ok(chunk) => {
                    self.raw_log.extend_from_slice(&chunk);
                    self.parser.process(&chunk);
                    while let Ok(more) = self.rx.try_recv() {
                        self.raw_log.extend_from_slice(&more);
                        self.parser.process(&more);
                    }
                }
                Err(RecvTimeoutError::Timeout) => {}
                Err(RecvTimeoutError::Disconnected) => return predicate(&self.text()),
            }
        }
    }

    /// Polls until `marker` appears on screen or `timeout` elapses.
    pub fn wait_for_text(&mut self, marker: &str, timeout: Duration) -> bool {
        self.wait_until(timeout, |screen| screen.contains(marker))
    }

    /// Sends Ctrl+C and waits for a clean exit; returns the exit code.
    pub fn send_ctrl_c_and_wait(&mut self, timeout: Duration) -> Option<i32> {
        self.write(b"\x03");
        let deadline = Instant::now() + timeout;
        loop {
            self.pump(50);
            if let Ok(Some(status)) = self.child.try_wait() {
                return Some(i32::try_from(status.exit_code()).unwrap_or(0));
            }
            if Instant::now() >= deadline {
                let _ = self.child.kill();
                return None;
            }
        }
    }

    /// Captures both raw ANSI bytes and decoded visible screen text under
    /// `logs/e2e/` and returns the decoded text artifact path.
    pub fn capture_artifact(&self, name: &str) -> String {
        let dir = format!("{}/logs/e2e", env!("CARGO_MANIFEST_DIR"));
        let _ = std::fs::create_dir_all(&dir);
        let ansi_path = format!("{dir}/{name}.ansi");
        let text_path = format!("{dir}/{name}.txt");
        let _ = std::fs::write(&ansi_path, &self.raw_log);
        let _ = std::fs::write(&text_path, self.text());
        text_path
    }

    /// Kills the child regardless of state (failure-path cleanup).
    pub fn kill(&mut self) {
        let _ = self.child.kill();
        wait_exit_code(&mut self.child, Duration::from_secs(2));
    }
}

impl Drop for Terminal {
    fn drop(&mut self) {
        self.kill();
    }
}
