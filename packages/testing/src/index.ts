export { type BenchmarkResult, runBenchmark } from "./benchmark/benchmark";
export { type KeyCodeName, KeyCodes } from "./keyboard/key-codes";
export { type KeyboardModifiers, MockKeyboard, type TypeOptions } from "./keyboard/keyboard";
export { customMatchers, setupMatchers } from "./matchers/index";
export { MockMouse, MouseButton, type MouseOptions } from "./mouse/mouse";
export { type PtySessionOptions, PtyTestSession } from "./pty/pty-session";
export { type RenderOptions, type RenderResult, render } from "./react/render";
export { ScreenQueryEngine, screen, type TargetElement } from "./screen/screen";
export { BetterTUIDriver, type FrameworkTestingDriver } from "./specs/drivers";
export { describeBehaviour } from "./specs/runner";
export { type CellAttributes, CellMatrix } from "./terminal/cell-matrix";
export {
  type CapturedFrame,
  TestTerminal,
  type TestTerminalOptions,
} from "./terminal/test-terminal";
export { createUserEvent, UserEventInstance } from "./user/user-event";
