import { useKeyboard, useRuntime } from "@bettertui/react";
import { useEffect, useState } from "react";
import {
  DEFAULT_THEME_MODE,
  getComponentTheme,
  getThemeTokens,
  type ThemeMode,
} from "../constants/theme";
import { useCommonDemoKeys } from "../lib/useCommonDemoKeys";

const DEMO_COUNT = 6;

/** Bright, saturated colours derived from the theme's semantic tokens. */
interface DemoColors {
  blue: string;
  green: string;
  amber: string;
  red: string;
  brand: string;
  slate: string;
  textOnBright: string;
  textOnDark: string;
  appBg: string;
  headerBg: string;
  headerFg: string;
  headerBorder: string;
  footerBg: string;
  footerFg: string;
  footerBorder: string;
  absoluteBg: string;
  absoluteFg: string;
  absoluteBorder: string;
}

function buildColors(mode: ThemeMode): DemoColors {
  const tokens = getThemeTokens(mode);
  const comp = getComponentTheme(mode);
  return {
    blue: tokens.info,
    green: tokens.success,
    amber: tokens.warning,
    red: tokens.destructive,
    brand: tokens.primary,
    slate: tokens.muted,
    textOnBright: tokens.primaryForeground,
    textOnDark: tokens.foreground,
    appBg: tokens.background,
    headerBg: tokens.secondary,
    headerFg: tokens.foreground,
    headerBorder: tokens.ring,
    footerBg: tokens.muted,
    footerFg: tokens.mutedForeground,
    footerBorder: comp.border,
    absoluteBg: tokens.destructive,
    absoluteFg: tokens.destructiveForeground,
    absoluteBorder: tokens.destructiveForeground,
  };
}

/** Layout + content applied to one of the three body panels for a demo. */
interface PanelSpec {
  visible: boolean;
  width?: number | string;
  height?: number | string;
  minWidth?: number | string;
  maxWidth?: number | string;
  minHeight?: number | string;
  flexGrow: number;
  flexShrink: number;
  backgroundColor: string;
  title: string;
  text: string;
  textFg: string;
}

/** One named layout configuration: body direction plus the three panels. */
interface DemoSpec {
  name: string;
  description: string;
  bodyFlexDirection: "row" | "column";
  bodyAlignItems: "stretch" | "center";
  bodyJustifyContent?: "space-between" | "center";
  sidebar: PanelSpec;
  main: PanelSpec;
  right: PanelSpec;
}

function panel(
  spec: Partial<PanelSpec> & {
    backgroundColor: string;
    title: string;
    text: string;
    textFg: string;
  },
): PanelSpec {
  return {
    visible: true,
    flexGrow: 0,
    flexShrink: 0,
    ...spec,
  };
}

/** Mirror of the six vanilla `setup*Layout` functions. */
function buildDemos(tw: number, th: number, colors: DemoColors): DemoSpec[] {
  return [
    {
      name: "Horizontal Layout",
      description: "Sidebar on left, main content on right",
      bodyFlexDirection: "row",
      bodyAlignItems: "stretch",
      sidebar: panel({
        width: Math.max(15, Math.floor(tw * 0.2)),
        minWidth: 15,
        backgroundColor: colors.slate,
        title: "SIDEBAR",
        text: "LEFT SIDEBAR",
        textFg: colors.textOnDark,
      }),
      main: panel({
        flexGrow: 1,
        flexShrink: 1,
        minWidth: 20,
        backgroundColor: colors.amber,
        title: "CONTENT",
        text: "MAIN CONTENT",
        textFg: colors.textOnBright,
      }),
      right: panel({
        visible: false,
        backgroundColor: colors.slate,
        title: "RIGHT",
        text: "RIGHT",
        textFg: colors.textOnDark,
      }),
    },
    {
      name: "Vertical Layout",
      description: "Top bar, main content fills the rest",
      bodyFlexDirection: "column",
      bodyAlignItems: "stretch",
      sidebar: panel({
        height: Math.max(3, Math.floor((th - 6) * 0.2)),
        minHeight: 3,
        backgroundColor: colors.green,
        title: "TOP BAR",
        text: "TOP BAR",
        textFg: colors.textOnDark,
      }),
      main: panel({
        flexGrow: 1,
        flexShrink: 1,
        minHeight: 5,
        backgroundColor: colors.amber,
        title: "CONTENT",
        text: "MAIN CONTENT",
        textFg: colors.textOnBright,
      }),
      right: panel({
        visible: false,
        backgroundColor: colors.slate,
        title: "RIGHT",
        text: "RIGHT",
        textFg: colors.textOnDark,
      }),
    },
    {
      name: "Centered Layout",
      description: "Content centered with margins",
      bodyFlexDirection: "row",
      bodyAlignItems: "stretch",
      bodyJustifyContent: "center",
      sidebar: panel({
        visible: false,
        backgroundColor: colors.slate,
        title: "SIDEBAR",
        text: "LEFT SIDEBAR",
        textFg: colors.textOnDark,
      }),
      main: panel({
        width: Math.max(30, Math.floor(tw * 0.6)),
        minWidth: 30,
        maxWidth: Math.floor(tw * 0.8),
        backgroundColor: colors.brand,
        title: "CENTERED",
        text: "CENTERED CONTENT",
        textFg: colors.textOnDark,
      }),
      right: panel({
        visible: false,
        backgroundColor: colors.slate,
        title: "RIGHT",
        text: "RIGHT",
        textFg: colors.textOnDark,
      }),
    },
    {
      name: "Three Column",
      description: "Left sidebar, center content, right sidebar",
      bodyFlexDirection: "row",
      bodyAlignItems: "stretch",
      sidebar: panel({
        width: Math.max(12, Math.floor(tw * 0.15)),
        minWidth: 12,
        backgroundColor: colors.red,
        title: "LEFT",
        text: "LEFT",
        textFg: colors.textOnDark,
      }),
      main: panel({
        flexGrow: 1,
        flexShrink: 1,
        minWidth: 20,
        backgroundColor: colors.green,
        title: "CENTER",
        text: "CENTER",
        textFg: colors.textOnDark,
      }),
      right: panel({
        width: Math.max(12, Math.floor(tw * 0.15)),
        minWidth: 12,
        backgroundColor: colors.blue,
        title: "RIGHT",
        text: "RIGHT",
        textFg: colors.textOnDark,
      }),
    },
    {
      name: "Equal Columns",
      description: "Three equal-width columns",
      bodyFlexDirection: "row",
      bodyAlignItems: "stretch",
      sidebar: panel({
        flexGrow: 1,
        flexShrink: 1,
        backgroundColor: colors.blue,
        title: "LEFT",
        text: "LEFT",
        textFg: colors.textOnDark,
      }),
      main: panel({
        flexGrow: 1,
        flexShrink: 1,
        backgroundColor: colors.amber,
        title: "CENTER",
        text: "CENTER",
        textFg: colors.textOnBright,
      }),
      right: panel({
        flexGrow: 1,
        flexShrink: 1,
        backgroundColor: colors.green,
        title: "RIGHT",
        text: "RIGHT",
        textFg: colors.textOnDark,
      }),
    },
    {
      name: "Justify Space-Between",
      description: "justifyContent: space-between",
      bodyFlexDirection: "row",
      bodyAlignItems: "center",
      bodyJustifyContent: "space-between",
      sidebar: panel({
        width: Math.max(12, Math.floor(tw * 0.12)),
        minWidth: 12,
        backgroundColor: colors.brand,
        title: "SIDE",
        text: "LEFT",
        textFg: colors.textOnDark,
      }),
      main: panel({
        flexGrow: 1,
        flexShrink: 1,
        minWidth: 20,
        backgroundColor: colors.amber,
        title: "MAIN",
        text: "CENTER",
        textFg: colors.textOnBright,
      }),
      right: panel({
        width: Math.max(12, Math.floor(tw * 0.12)),
        minWidth: 12,
        backgroundColor: colors.blue,
        title: "SIDE",
        text: "RIGHT",
        textFg: colors.textOnDark,
      }),
    },
  ];
}

/**
 * React port of the vanilla `layoutSystem.example.ts` — six flex layout
 * configurations cycled with SPACE (next), R (restart) and P (autoplay
 * toggle); a four-second timer auto-advances while autoplay is on.
 */
export function LayoutSystemExample() {
  const renderer = useRuntime();
  const [mode, setMode] = useState<ThemeMode>(() => renderer.themeMode ?? DEFAULT_THEME_MODE);
  const [demoIndex, setDemoIndex] = useState(0);
  const [autoplay, setAutoplay] = useState(true);
  const [applyNonce, setApplyNonce] = useState(0);
  const colors = buildColors(mode);
  useCommonDemoKeys();

  useEffect(() => {
    renderer.setBackgroundColor(colors.appBg);
  }, [renderer, colors.appBg]);

  // Rebuild colours when the renderer theme mode changes (vanilla listens to
  // the same event and re-applies the current demo).
  useEffect(() => {
    const onThemeMode = (nextMode: ThemeMode) => {
      setMode(nextMode);
    };
    renderer.on("theme_mode", onThemeMode);
    return () => {
      renderer.off("theme_mode", onThemeMode);
    };
  }, [renderer]);

  // Autoplay advances every four seconds; every re-apply restarts the timer,
  // matching the vanilla setTimeout-per-apply behaviour.
  useEffect(() => {
    if (!autoplay) {
      return;
    }
    const timer = setTimeout(() => {
      setDemoIndex((index) => (index + 1) % DEMO_COUNT);
    }, 4000);
    return () => {
      clearTimeout(timer);
    };
  }, [autoplay, demoIndex, applyNonce]);

  useKeyboard((key) => {
    if (key.name === "space") {
      setDemoIndex((index) => (index + 1) % DEMO_COUNT);
      setApplyNonce((nonce) => nonce + 1);
    } else if (key.name === "r") {
      setDemoIndex(0);
      setApplyNonce((nonce) => nonce + 1);
    } else if (key.name === "p") {
      setAutoplay((enabled) => !enabled);
    }
  });

  const demos = buildDemos(renderer.terminalWidth, renderer.terminalHeight, colors);
  const demo = demos[demoIndex];
  const autoplayStatus = autoplay ? "AUTO" : "MANUAL";

  const renderPanel = (key: string, spec: PanelSpec) => (
    <box
      key={key}
      layout={{ display: spec.visible ? "flex" : "none" }}
      width={spec.width}
      height={spec.height}
      minWidth={spec.minWidth}
      maxWidth={spec.maxWidth}
      minHeight={spec.minHeight}
      flexGrow={spec.flexGrow}
      flexShrink={spec.flexShrink}
      backgroundColor={spec.backgroundColor}
      border
      borderStyle="single"
      title={spec.title}
      titleAlignment="center"
      flexDirection="row"
      alignItems="center"
      justifyContent="center"
    >
      <text fg={spec.textFg} key={spec.text}>
        {spec.text}
      </text>
    </box>
  );

  return (
    <box
      flexDirection="column"
      width="100%"
      height="100%"
      position="relative"
      backgroundColor={colors.appBg}
    >
      <box
        height={3}
        flexGrow={0}
        flexShrink={0}
        flexDirection="row"
        alignItems="center"
        justifyContent="center"
        backgroundColor={colors.headerBg}
        border
        borderStyle="single"
        borderColor={colors.headerBorder}
      >
        <text bold fg={colors.headerFg} key={demo.name}>
          {demo.name}
        </text>
        <text fg={colors.headerFg}>{"  "}</text>
        <text italic fg={colors.headerFg} key={demoIndex}>
          {`(${demoIndex + 1}/${DEMO_COUNT})`}
        </text>
        <text
          fg={colors.headerFg}
          key={`${demo.description}-${autoplayStatus}`}
        >{`  —  ${demo.description}  [${autoplayStatus}]`}</text>
      </box>

      <box
        flexGrow={1}
        flexShrink={1}
        flexDirection={demo.bodyFlexDirection}
        alignItems={demo.bodyAlignItems}
        justifyContent={demo.bodyJustifyContent}
      >
        {renderPanel("sidebar", demo.sidebar)}
        {renderPanel("main", demo.main)}
        {renderPanel("right", demo.right)}
      </box>

      <box
        height={3}
        flexGrow={0}
        flexShrink={0}
        flexDirection="row"
        alignItems="center"
        justifyContent="center"
        backgroundColor={colors.footerBg}
        border
        borderStyle="single"
        borderColor={colors.footerBorder}
      >
        <text
          flexGrow={1}
          flexShrink={1}
          textAlign="center"
          fg={colors.footerFg}
          key={autoplay ? "footer-on" : "footer-off"}
        >
          {`SPACE: next | R: restart | P: autoplay (${autoplay ? "ON" : "OFF"})`}
        </text>
      </box>

      <box
        layout={{ position: "absolute", bottom: 1, right: 1 }}
        zIndex={150}
        width={16}
        height={3}
        backgroundColor={colors.absoluteBg}
        border
        borderStyle="single"
        borderColor={colors.absoluteBorder}
        flexDirection="row"
        alignItems="center"
        justifyContent="center"
      >
        <text flexGrow={1} flexShrink={1} textAlign="center" fg={colors.absoluteFg}>
          {"BOTTOM RIGHT"}
        </text>
      </box>
    </box>
  );
}

export default LayoutSystemExample;
