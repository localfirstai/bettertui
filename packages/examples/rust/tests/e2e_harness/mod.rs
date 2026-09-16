//! Black-box PTY test harness for the example binaries — the Rust
//! counterpart of `@microsoft/tui-test` used by the vanilla-ts e2e suite.
//!
//! Each test spawns the real binary in a pseudo-terminal, feeds raw key
//! bytes, and asserts on the rendered screen through a `vt100` terminal
//! emulator. No application code is imported by the tests.

#![allow(dead_code)]

use std::io::Read;
use std::time::{Duration, Instant};

use portable_pty::{CommandBuilder, PtySize, native_pty_system};
use vt100::Parser;

/// A running example inside a pseudo-terminal plus its emulated screen.
pub struct Terminal {
    pub writer: Box<dyn std::io::Write + Send>,
    pub reader: Box<dyn Read + Send>,
    pub reader_fd: i32,
    pub master: Box<dyn portable_pty::MasterPty + Send>,
    pub child: Box<dyn portable_pty::Child + Send + Sync>,
    parser: Parser,
    pending: Vec<u8>,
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
            Ok(None) => std::thread::sleep(Duration::from_millis(50)),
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
        cmd.cwd(env!("CARGO_MANIFEST_DIR"));

        let child = pair.slave.spawn_command(cmd).expect("spawn example");
        drop(pair.slave);

        let writer = pair.master.take_writer().expect("pty writer");
        let reader = pair.master.try_clone_reader().expect("pty reader");

        // The reader is a boxed trait object without a stable fd; poll its
        // master-side fd instead, which signals readable data.
        let reader_fd = pair.master.as_raw_fd().expect("master fd");

        Self {
            writer,
            reader,
            reader_fd,
            master: pair.master,
            child,
            parser: Parser::new(rows, cols, 0),
            pending: Vec::new(),
            rows,
            cols,
        }
    }

    /// Writes raw key bytes to the terminal (e.g. `b"\r"`, `b"\x1b"`, `b"\x03"`).
    pub fn write(&mut self, keys: &[u8]) {
        use std::io::Write;
        self.writer.write_all(keys).expect("write keys");
        self.writer.flush().expect("flush keys");
    }

    /// Drains whatever the child produced into the emulator, waiting up to
    /// `millis` for output with `poll(2)` so an idle PTY never blocks.
    pub fn pump(&mut self, millis: u64) {
        let deadline = Instant::now() + Duration::from_millis(millis);
        let mut pollfds = [libc::pollfd {
            fd: self.reader_fd,
            events: libc::POLLIN,
            revents: 0,
        }];
        loop {
            let remaining = deadline.saturating_duration_since(Instant::now());
            let timeout = remaining.as_millis() as i32;
            let ready = unsafe { libc::poll(pollfds.as_mut_ptr(), 1, timeout) };
            if ready <= 0 {
                break;
            }
            let mut chunk = [0u8; 65536];
            match self.reader.read(&mut chunk) {
                Ok(0) => break,
                Ok(n) => self.pending.extend_from_slice(&chunk[..n]),
                Err(_) => break,
            }
            if Instant::now() >= deadline {
                break;
            }
        }
        let drained = std::mem::take(&mut self.pending);
        self.parser.process(&drained);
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

    /// Polls until `marker` appears on screen or the timeout elapses.
    pub fn wait_for_text(&mut self, marker: &str, timeout: Duration) -> bool {
        let deadline = Instant::now() + timeout;
        loop {
            self.pump(100);
            if self.text().contains(marker) {
                return true;
            }
            if Instant::now() >= deadline {
                return false;
            }
        }
    }

    /// Sends Ctrl+C and waits for a clean exit; returns the exit code.
    pub fn send_ctrl_c_and_wait(&mut self, timeout: Duration) -> Option<i32> {
        self.write(b"\x03");
        self.pump(500);
        let deadline = Instant::now() + timeout;
        loop {
            self.pump(100);
            if let Ok(Some(status)) = self.child.try_wait() {
                return Some(i32::try_from(status.exit_code()).unwrap_or(0));
            }
            if Instant::now() >= deadline {
                let _ = self.child.kill();
                return None;
            }
        }
    }

    /// Bytes received since the last call (probe helper).
    pub fn drain_recent(&mut self) -> Vec<u8> {
        self.pump(50);
        std::mem::take(&mut self.pending)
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

/// Absolute path of a built example binary in this package.
pub fn bin_path(name: &str) -> String {
    let manifest = env!("CARGO_MANIFEST_DIR");
    let profile = if cfg!(debug_assertions) {
        "debug"
    } else {
        "release"
    };
    format!("{manifest}/target/{profile}/{name}")
}

/// Appends raw output to the failure-artifact directory (`logs/e2e/`).
pub fn capture_artifact(name: &str, raw: &[u8]) -> String {
    let dir = format!("{}/logs/e2e", env!("CARGO_MANIFEST_DIR"));
    let _ = std::fs::create_dir_all(&dir);
    let path = format!("{dir}/{name}.ansi");
    let _ = std::fs::write(&path, raw);
    path
}
