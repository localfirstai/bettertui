// ── Renderer entry point ──────────────────────────────────────────────────────

export type { RuntimeContextValue } from "./context/runtimeContext";
// ── Runtime context ───────────────────────────────────────────────────────────
export { RuntimeContext, useRuntimeContext } from "./context/runtimeContext";
export type { TerminalDimensions, ThemeMode, UseKeyboardOptions } from "./hooks/index";
// ── Hooks ─────────────────────────────────────────────────────────────────────
export {
  useEffectEvent,
  useFocus,
  useKeyboard,
  useRuntime,
  useTerminalDimensions,
  useTheme,
  useTimeline,
} from "./hooks/index";
// ── DevTools ──────────────────────────────────────────────────────────────────
export { initReactDevTools } from "./reconciler/devtools";
export type { Root } from "./reconciler/renderer";
export { createRoot } from "./reconciler/renderer";
export type {
  BaseProps,
  BetterTUIElementType,
  BorderSide,
  BoxProps,
  InputProps,
  ScrollBoxProps,
  TextProps,
} from "./types/jsx.types";
