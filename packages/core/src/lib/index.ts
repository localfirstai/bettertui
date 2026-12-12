export type { Clock, TimerHandle } from "./clock";
export { SystemClock } from "./clock";
export type {
  ActiveKeyInfo,
  BindingInfo,
  CommandContext,
  CommandEntry,
  CommandHandler,
  InterceptContext,
  InterceptHandler,
  KeyListener,
  KeymapEvent,
  KeymapOptions,
} from "./keybinding";
export { Keymap } from "./keybinding";
export type { KeyHandlerEventMap } from "./keyHandler";
export {
  InternalKeyHandler,
  KeyEvent as KeyboardEvent,
  KeyEvent,
  KeyHandler,
  PasteEvent,
} from "./keyHandler";
export { KeyInput } from "./keyInput";
export type {
  KeyEventType,
  ParsedKey,
  ParseKeypressOptions,
} from "./parseKeypress";
export {
  nonAlphanumericKeys,
  parseKeypress,
  terminalNamedSingleStrokeKeys,
} from "./parseKeypress";
export {
  kittyNamedSingleStrokeKeys,
  parseKittyKeyboard,
} from "./parseKeypressKitty";
export type { MouseEventType, RawMouseEvent, ScrollInfo } from "./parseMouse";
export { MouseParser } from "./parseMouse";
export type {
  KeyAliasMap,
  KeyBinding,
  KeyBindingLike,
  KeyBindingLookup,
} from "./renderableKeyBindings";

export {
  buildKeyBindingsMap,
  defaultKeyAliases,
  getKeyBindingAction,
  getKeyBindingKey,
  getKeyBindingKeys,
  keyBindingToString,
  matchesKeyBinding,
  mergeKeyAliases,
  mergeKeyBindings,
} from "./renderableKeyBindings";
export type {
  PasteMetadata,
  StdinEvent,
  StdinParserOptions,
  StdinParserProtocolContext,
  StdinResponseProtocol,
} from "./stdinParser";
export { StdinParser } from "./stdinParser";
export type { ValidationError, ValidationResult } from "./validation";
export {
  isValidColor,
  validate,
  validateLayoutConstraints,
  validateStyle,
  warnIfInvalid,
} from "./validation";

// ── New exports ───────────────────────────────────────────────────────────────

export type { EnvVarConfig } from "./env";
export {
  clearEnvCache,
  env,
  generateEnvColored,
  generateEnvMarkdown,
  getAllEnvVarConfigs,
  getEnvVarConfig,
  registerEnvVar,
} from "./env";
export {
  CliRenderEvents,
  InputEvents,
  LayoutEvents,
  RenderableEvents,
  SelectEvents,
  SliderEvents,
  TabSelectEvents,
} from "./renderableEvents";
export type { ColorInput } from "./rgba";
export { parseColor, RGBA, rgbaToEngineColor } from "./rgba";

export {
  destroySingleton,
  getSingleton,
  hasSingleton,
  singleton,
} from "./singleton";
export type { StylableInput, TextChunk } from "./styledText";
export {
  bg,
  // Named bg colors
  bgBlack,
  bgBlue,
  bgCyan,
  bgGreen,
  bgMagenta,
  bgRed,
  bgWhite,
  bgYellow,
  // Named fg colors
  black,
  blink,
  blue,
  // Style attribute helpers
  bold,
  brightBlack,
  brightBlue,
  brightCyan,
  brightGreen,
  brightMagenta,
  brightRed,
  brightWhite,
  brightYellow,
  cyan,
  dim,
  // Curried helpers
  fg,
  green,
  isStyledText,
  italic,
  link,
  magenta,
  red,
  reverse,
  StyledText,
  strikethrough,
  stringToStyledText,
  styledTextToAnsi,
  TextAttributes,
  t,
  underline,
  visibleWidth,
  white,
  yellow,
} from "./styledText";
export type { TimelineOptions, TweenConfig } from "./timeline";
export { createTimeline, Timeline } from "./timeline";
export type { VNode } from "./vnode";

export {
  ASCIIFont as VNodeASCIIFont,
  // VNode factories (prefixed to avoid clash with widget classes)
  Box as VNodeBox,
  Code as VNodeCode,
  delegate,
  Generic,
  h,
  Input as VNodeInput,
  instantiate,
  maybeMakeRenderable,
  ScrollBox as VNodeScrollBox,
  Select as VNodeSelect,
  TabSelect as VNodeTabSelect,
  Text as VNodeText,
  vstyles,
} from "./vnode";
export { wordBoundaryLeft, wordBoundaryRight } from "./wordBoundary";
