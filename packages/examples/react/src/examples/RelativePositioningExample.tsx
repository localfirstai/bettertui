import { useKeyboard, useRuntime } from "@bettertui/react";
import { useEffect, useRef, useState } from "react";
import { DEFAULT_THEME_MODE, getThemeTokens, type ThemeMode } from "../constants/theme";
import { useCommonDemoKeys } from "../lib/useCommonDemoKeys";

const BOX_A_W = 32;
const BOX_A_H = 9;
const BOX_B_W = 32;
const BOX_B_H = 8;

interface DemoTheme {
  bg: string;
  surface: string;
  headerBg: string;
  headerFg: string;
  footerBg: string;
  footerFg: string;
  borderHighlight: string;
  primary: string;
  success: string;
  warning: string;
  text: string;
  textMuted: string;
}

function buildTheme(mode: ThemeMode): DemoTheme {
  const tokens = getThemeTokens(mode);
  return {
    bg: tokens.background,
    surface: tokens.secondary,
    headerBg: tokens.secondary,
    headerFg: tokens.primary,
    footerBg: tokens.muted,
    footerFg: tokens.mutedForeground,
    borderHighlight: tokens.primary,
    primary: tokens.primary,
    success: tokens.success,
    warning: tokens.warning,
    text: tokens.foreground,
    textMuted: tokens.mutedForeground,
  };
}

interface StagePositions {
  ax: number;
  ay: number;
  bx: number;
  by: number;
}

/**
 * React port of the vanilla `relativePositioning.example.ts` — three parent
 * boxes animate inside a clipped stage (Lissajous sweep, vertical travel and
 * one static), showing that child positions are relative to their parent.
 * `+` slows the animation down, `-` speeds it up.
 */
export function RelativePositioningExample() {
  const renderer = useRuntime();
  const [mode] = useState<ThemeMode>(() => renderer.themeMode ?? DEFAULT_THEME_MODE);
  const theme = buildTheme(mode);
  const [speed, setSpeed] = useState(4000);
  const speedRef = useRef(4000);
  const animationTimeRef = useRef(0);
  const [positions, setPositions] = useState<StagePositions>({ ax: 0, ay: 0, bx: 0, by: 0 });
  const [staticTop] = useState(() => Math.max(1, Math.max(16, renderer.viewportHeight - 13) - 8));
  useCommonDemoKeys();

  useEffect(() => {
    renderer.setBackgroundColor(theme.bg);
  }, [renderer, theme.bg]);

  // Drive the stage animation from the frame loop. Positions are kept as
  // numbers so React bails out on frames where nothing moved.
  useEffect(() => {
    const onFrame = (deltaMs: number) => {
      animationTimeRef.current += deltaMs;

      const stageW = Math.max(40, renderer.terminalWidth - 6);
      const stageH = Math.max(16, renderer.viewportHeight - 13);
      const speedMs = speedRef.current;

      const angle = (animationTimeRef.current / speedMs) * Math.PI * 2;
      const ax = Math.round((Math.sin(angle * 2 + Math.PI / 4) * 0.5 + 0.5) * (stageW - BOX_A_W));
      const ay = Math.round((Math.sin(angle * 3) * 0.5 + 0.5) * (stageH - BOX_A_H));

      const bx = Math.max(0, Math.min(stageW - BOX_B_W, Math.floor(stageW * 0.62)));
      const vertical = (animationTimeRef.current / (speedMs * 1.5)) * Math.PI * 2;
      const by = Math.round((Math.sin(vertical) * 0.5 + 0.5) * (stageH - BOX_B_H));

      setPositions((prev) =>
        prev.ax === ax && prev.ay === ay && prev.bx === bx && prev.by === by
          ? prev
          : { ax, ay, bx, by },
      );
    };
    renderer.setFrameCallback(onFrame);
    return () => {
      renderer.removeFrameCallback(onFrame);
    };
  }, [renderer]);

  useKeyboard((key) => {
    if (key.name === "+" || key.name === "=") {
      const next = Math.min(8000, speedRef.current + 500);
      speedRef.current = next;
      setSpeed(next);
    } else if (key.name === "-" || key.name === "_") {
      const next = Math.max(500, speedRef.current - 500);
      speedRef.current = next;
      setSpeed(next);
    }
  });

  return (
    <box flexDirection="column" width="100%" height="100%" backgroundColor={theme.bg}>
      <box
        height={3}
        flexGrow={0}
        flexShrink={0}
        flexDirection="row"
        alignItems="center"
        justifyContent="center"
        backgroundColor={theme.headerBg}
        border
        borderStyle="double"
        borderColor={theme.borderHighlight}
      >
        <text flexGrow={1} flexShrink={1} textAlign="center" fg={theme.headerFg}>
          {"Relative Positioning Demo - Child positions are relative to parent"}
        </text>
      </box>

      <box
        flexGrow={1}
        flexShrink={1}
        flexDirection="column"
        alignItems="stretch"
        position="relative"
        padding={2}
        backgroundColor={theme.bg}
      >
        <box
          position="relative"
          flexGrow={1}
          flexShrink={1}
          marginTop={1}
          overflow="hidden"
          border
          borderStyle="double"
          borderColor={theme.borderHighlight}
          backgroundColor={theme.bg}
        >
          {/* Parent A — sweeps the whole stage on a Lissajous figure */}
          <box layout={{ position: "absolute", left: positions.ax, top: positions.ay }} zIndex={50}>
            <box
              width={BOX_A_W}
              height={BOX_A_H}
              backgroundColor={theme.surface}
              zIndex={1}
              border
              borderStyle="double"
              borderColor={theme.primary}
              title="Parent A (moves in circle)"
              titleAlignment="center"
              flexDirection="row"
              alignItems="stretch"
              justifyContent="space-between"
            >
              <box
                flexGrow={1}
                flexShrink={1}
                minWidth={8}
                backgroundColor={theme.success}
                border
                borderStyle="single"
                borderColor={theme.headerBg}
                title="Child 1"
                titleAlignment="center"
              />
              <box
                flexGrow={1}
                flexShrink={1}
                minWidth={8}
                backgroundColor={theme.warning}
                border
                borderStyle="single"
                borderColor={theme.headerBg}
                title="Child 2"
                titleAlignment="center"
              />
              <box
                flexGrow={1}
                flexShrink={1}
                minWidth={8}
                backgroundColor={theme.primary}
                border
                borderStyle="single"
                borderColor={theme.headerBg}
                title="Child 3"
                titleAlignment="center"
              />
            </box>
          </box>

          {/* Parent B — travels vertically */}
          <box layout={{ position: "absolute", left: positions.bx, top: positions.by }} zIndex={50}>
            <box
              width={BOX_B_W}
              height={BOX_B_H}
              backgroundColor={theme.surface}
              zIndex={1}
              border
              borderStyle="round"
              borderColor={theme.success}
              title="Parent B (moves vertically)"
              titleAlignment="center"
              padding={1}
              flexDirection="column"
              justifyContent="space-between"
            >
              <text zIndex={2} fg={theme.text} key={`${positions.bx}-${positions.by}`}>
                {`Parent B Position: (${positions.bx}, ${positions.by})`}
              </text>
              <text zIndex={2} fg={theme.textMuted}>
                {"Child at relative (1,3)"}
              </text>
            </box>
          </box>

          {/* Static parent — pinned near the bottom-left corner of the stage */}
          <box layout={{ position: "absolute", left: 1, top: staticTop }} zIndex={50}>
            <box
              width={32}
              height={7}
              backgroundColor={theme.surface}
              zIndex={1}
              border
              borderStyle="single"
              borderColor={theme.warning}
              title="Static Parent (doesn't move)"
              titleAlignment="center"
              padding={1}
              flexDirection="column"
              overflow="hidden"
            >
              <text zIndex={2} fg={theme.textMuted}>
                {"Static child at (2,2)"}
              </text>
              <text zIndex={2} fg={theme.textMuted}>
                {"Never moves from here"}
              </text>
            </box>
          </box>
        </box>
      </box>

      <box
        height={3}
        flexGrow={0}
        flexShrink={0}
        flexDirection="row"
        alignItems="center"
        justifyContent="space-between"
        backgroundColor={theme.footerBg}
        border
        borderStyle="single"
        borderColor={theme.borderHighlight}
        paddingLeft={2}
        paddingRight={2}
      >
        <text fg={theme.footerFg} key={speed}>{`Speed: ${speed}ms`}</text>
        <box flexDirection="row" flexShrink={0}>
          <text fg={theme.footerFg}>{"Range: "}</text>
          <text dim fg={theme.footerFg}>
            {"(min: 500ms, max: 8000ms)"}
          </text>
          <text fg={theme.footerFg}>{' | "+" slow down  "-" speed up  (step: 500ms)'}</text>
        </box>
      </box>
    </box>
  );
}

export default RelativePositioningExample;
