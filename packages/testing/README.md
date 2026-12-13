# `@bettertui/testing`

> **Website:** [bettertui.dev](https://bettertui.dev) | **Source:** [github.com/localfirstai/bettertui](https://github.com/localfirstai/bettertui)

A specification-first testing toolkit and headless driver suite for BetterTUI applications. It is a private workspace package (`packages/testing`) used by the monorepo; its own tests run through `packages/testing/vitest.config.ts`.

`@bettertui/testing` provides everything needed to unit test, integration test, and end-to-end (E2E) test terminal user interfaces (TUIs) — including React 19 component rendering, headless 2D cell grid inspection, user event simulation, custom Vitest matchers, and optional real pseudo-terminal (`node-pty`) process testing.

> For black-box E2E suites that drive a real PTY and terminal emulator, prefer [`@microsoft/tui-test`](https://github.com/microsoft/tui-test) as used by `packages/examples/*/e2e/`.

---

## Features

- 🖥️ **Headless Terminal Engine (`TestTerminal`)**: In-memory 2D cell grid for instant terminal frame rendering and attribute assertions without spawning real processes. `terminal.write(ansi)` decodes cursor-positioned ANSI output into the grid.
- ⚛️ **React 19 Render Harness (`render`)**: React 19 reconciler integration with automatic `act()` state wrapping and cleanup.
- 🔍 **Screen Query Engine (`screen`)**: Testing-Library-style queries (`getByText`, `findByText`, `getByRole`, `debug`) over the 2D terminal cell matrix.
- 🖱️ **User Event Simulator (`createUserEvent`)**: Input simulation (`user.click`, `user.type`, `user.pressKey`, `user.paste`, `user.scroll`).
- ⌨️ **VT100 & SGR Encoders (`MockKeyboard`, `MockMouse`)**: ANSI escape sequence generators for key chords, modifiers, and mouse clicks/drags.
- 🚀 **Process E2E Runner (`PtyTestSession`)**: Spawns an application inside a pseudo-terminal when the optional `node-pty` package is installed; otherwise it falls back to a mock mode with a console warning.
- 🎯 **Custom Vitest Matchers (`setupMatchers`, `customMatchers`)**: `toMatchGoldenFrame`, `toBeFocused`, and `toHaveCell`.
- 📐 **Behavioral Spec Suite (`describeBehaviour`, `BetterTUIDriver`)**: Contract-driven test runner for UI primitives and interactive widgets.
- ⚡ **Performance Benchmarking (`runBenchmark`)**: Latency and throughput profiling.

---

## Installation

`@bettertui/testing` is a workspace package. Reference it from another workspace package:

```json
{
  "devDependencies": {
    "@bettertui/testing": "workspace:*"
  }
}
```

If you use Vitest, register the matchers in a setup file (e.g. `vitest.setup.ts`):

```ts
import { setupMatchers } from "@bettertui/testing";

setupMatchers();
```

---

## Quick Start: Component Unit Testing

Render React TUI components with `render` and `createUserEvent`:

```tsx
import { createUserEvent, render } from "@bettertui/testing";
import { useState } from "react";
import { expect, test } from "vitest";

function Counter() {
  const [count, setCount] = useState(0);
  return (
    <box borderStyle="single">
      <text>Count: {count}</text>
    </box>
  );
}

test("renders the counter", () => {
  const result = render(<Counter />);
  const user = createUserEvent(result.terminal);

  expect(result.terminal.matrix.renderTextFrame()).toContain("Count: 0");
  await user.pressKey("Enter");

  result.unmount();
});
```

`render(node, options)` returns `{ terminal, unmount, rerender, debug }`.

---

## Headless Terminal Driver (`TestTerminal`)

For low-level testing without React, use `TestTerminal` to feed ANSI output and inspect cells:

```ts
import { TestTerminal } from "@bettertui/testing";

const terminal = new TestTerminal({ width: 20, height: 5 });

// Decode cursor-positioned ANSI into the cell grid
terminal.write("\x1b[2;3H\x1b[38;2;255;128;0mHello World!\x1b[0m");

// Plain-text frame
console.log(terminal.renderText());

// Query individual 2D grid cells
const cell = terminal.getCell(2, 1);
expect(cell?.char).toBe("H");
expect(cell?.fg).toBe("rgb(255,128,0)");
```

---

## User Event Simulation (`createUserEvent`)

```ts
import { createUserEvent } from "@bettertui/testing";

const user = createUserEvent(terminal);

// Type text into the focused input
await user.type("Hello world");

// Send key chords
await user.keyboard.press("Ctrl+c");
await user.keyboard.press("Enter");

// Click, scroll, paste
await user.click({ text: "Submit", x: 10, y: 5, width: 6, height: 1 });
await user.scroll({ text: "List", x: 2, y: 4, width: 4, height: 1 }, "down", 3);
await user.paste("Pasted clipboard text");
```

---

## Real End-to-End Testing (`PtyTestSession`)

When the optional `node-pty` native module is resolvable, `PtyTestSession` spawns your application inside a real pseudo-terminal. Without it, the session runs in a mock mode.

```ts
import { PtyTestSession } from "@bettertui/testing";
import { expect, test } from "vitest";

test("E2E: launches CLI application and responds to user input", async () => {
  const pty = new PtyTestSession({
    command: "node",
    args: ["./dist/cli.js"],
    cols: 80,
    rows: 24,
  });

  try {
    await pty.start();
    await pty.waitForOutput("Welcome to BetterTUI");

    pty.write("\r");
    await pty.waitForOutput("Select Option");

    pty.resize(120, 40);
    expect(pty.getBuffer()).toContain("Select Option");
  } finally {
    await pty.stop();
  }
});
```

---

## Custom Vitest Matchers

```ts
import { setupMatchers } from "@bettertui/testing";

setupMatchers();

// 1. Assert a text frame matches a golden frame stored in `__goldens__/<name>.ansi`
//    (create or refresh goldens with UPDATE_GOLDENS=1)
expect(terminal).toMatchGoldenFrame("dashboard-initial");

// 2. Assert a terminal has a focused element
expect(terminal).toBeFocused();

// 3. Assert a specific cell state
expect(terminal).toHaveCell(0, 0, { char: "A", bold: true });
```

The matcher implementations are also exported as `customMatchers` for direct `expect.extend(customMatchers)` usage.

---

## Behavioral Specification Suite

`describeBehaviour` registers each spec as a Vitest test and hands it a fresh `BetterTUIDriver`:

```ts
import { describeBehaviour } from "@bettertui/testing";
import { expect } from "vitest";

describeBehaviour("Button Behavioural Specification", (registerSpec) => {
  registerSpec("renders label and captures key events", async (driver) => {
    const terminal = await driver.render("Click Me");
    await driver.pressKey("Enter");
    expect(terminal.matrix.renderTextFrame()).toContain("Click Me");
  });
});
```

`driver.render(component)` accepts an ANSI string (written into the terminal grid) or a `(terminal) => void` render callback.

---

## Performance Benchmarking

```ts
import { runBenchmark } from "@bettertui/testing";

const result = await runBenchmark({
  name: "Large List Render Benchmark",
  iterations: 100,
  fn: async () => {
    render(<LargeList items={Array.from({ length: 1000 }, (_, i) => i)} />);
  },
});

console.log(`FPS: ${result.fps}`);
console.log(`Average Latency: ${result.avgLatencyMs} ms`);
```

---

## API Reference

### React Harness & Queries

- `render(ui, options?)`: Mounts a React TUI component tree. Returns `{ terminal, unmount, rerender, debug }`.
- `screen.getByText(matcher)`: Finds an element matching text in the 2D grid.
- `screen.findByText(matcher)`: Async wait for a text element to appear.
- `screen.getByRole(role)`: Finds an element by structural role.
- `screen.debug()`: Prints the current 2D terminal character matrix to stdout.

### Terminal & Inputs

- `TestTerminal({ width, height })`: Headless terminal instance with `write(ansi)`, `renderText()`, `captureFrame()`, `getCell(x, y)`, `resize(w, h)`.
- `MockKeyboard(terminal)`: ANSI keyboard sequence encoder.
- `MockMouse(terminal)`: SGR 1006 mouse encoder.
- `createUserEvent(terminal)`: High-level interaction helper (`click`, `type`, `pressKey`, `paste`, `scroll`).
- `PtyTestSession(options)`: Real pseudo-terminal process spawner (requires optional `node-pty`).
- `runBenchmark(options)`: Latency and throughput benchmarking harness.
