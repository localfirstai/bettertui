/**
 * Multi-Tab Demo — polished showcase of BetterTUI components.
 *
 * React port of the vanilla `multitab.example.ts`. A tab bar switches between
 * six content panes: styled text samples with a live gradient, border
 * layouts, an animated border phase, a bouncing box, title alignment and
 * keyboard border toggles.
 */

import type { TabOption, TabSelect } from "@bettertui/core";
import { useKeyboard, useRuntime } from "@bettertui/react";
import { useEffect, useRef, useState } from "react";
import type { ThemeMode } from "../constants/theme";
import { DEFAULT_THEME_MODE, getComponentTheme, getThemeTokens } from "../constants/theme";
import { getBorderFromSides } from "../lib/borderSides";
import { hsvToRgb, rgbaToHex } from "../lib/colorUtils";
import { useCommonDemoKeys } from "../lib/useCommonDemoKeys";
import { CoreTabSelect } from "../widgets";

// ── Theme ────────────────────────────────────────────────────────────────────

interface DemoTheme {
  bg: string;
  surface: string;
  surfaceHighlight: string;
  headerBg: string;
  headerFg: string;
  footerBg: string;
  footerFg: string;
  border: string;
  borderHighlight: string;
  primary: string;
  success: string;
  warning: string;
  danger: string;
  info: string;
  text: string;
  textMuted: string;
}

/** Map the shared theme tokens onto the colors used across this demo. */
function buildTheme(mode: ThemeMode): DemoTheme {
  const tokens = getThemeTokens(mode);
  const comp = getComponentTheme(mode);
  return {
    bg: tokens.background,
    surface: tokens.secondary,
    surfaceHighlight: tokens.primary,
    headerBg: tokens.secondary,
    headerFg: tokens.primary,
    footerBg: tokens.muted,
    footerFg: tokens.mutedForeground,
    border: comp.border,
    borderHighlight: tokens.primary,
    primary: tokens.primary,
    success: tokens.success,
    warning: tokens.warning,
    danger: tokens.destructive,
    info: tokens.info,
    text: tokens.foreground,
    textMuted: tokens.mutedForeground,
  };
}

// ── Static content ───────────────────────────────────────────────────────────

const TAB_TITLES = ["Typography", "Layouts", "Borders", "Motion", "Alignment", "Controls"] as const;

const TAB_OPTIONS: TabOption[] = TAB_TITLES.map((title, index) => ({
  name: title,
  description: `Tab ${index + 1}/${TAB_TITLES.length} — ←/→ to switch | Ctrl+C to exit`,
  value: title,
}));

const TEXT_STYLES: Array<{
  label: string;
  desc: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  dim?: boolean;
}> = [
  { label: "Bold", bold: true, desc: "Bold weight" },
  { label: "Italic", italic: true, desc: "Italic style" },
  { label: "Underline", underline: true, desc: "Underlined" },
  { label: "Dim", dim: true, desc: "Reduced opacity" },
  { label: "Bold+Italic", bold: true, italic: true, desc: "Combined" },
];

const SPECTRUM_CELLS = 48;

type BorderStyleName = "single" | "double" | "round" | "ascii" | "thick" | "dashed";

const BORDER_SAMPLES: Array<{
  id: string;
  name: string;
  style: BorderStyleName;
  color: "border" | "primary" | "success" | "warning" | "info" | "danger";
}> = [
  { id: "single", name: "Single", style: "single", color: "border" },
  { id: "double", name: "Double", style: "double", color: "primary" },
  { id: "round", name: "Rounded", style: "round", color: "success" },
  { id: "thick", name: "Thick", style: "thick", color: "warning" },
  { id: "ascii", name: "ASCII", style: "ascii", color: "info" },
  { id: "dashed", name: "Dashed", style: "dashed", color: "danger" },
];

const TITLE_ALIGNMENTS: Array<{
  align: "left" | "center" | "right";
  color: "danger" | "success" | "info";
}> = [
  { align: "left", color: "danger" },
  { align: "center", color: "success" },
  { align: "right", color: "info" },
];

const BORDER_CONTROLS: Array<[string, string]> = [
  ["t", "Toggle top border"],
  ["r", "Toggle right border"],
  ["b", "Toggle bottom border"],
  ["l", "Toggle left border"],
];

/** Which border sides are active in each phase of the animated border box. */
const PHASE_SIDES: Record<"top" | "right" | "bottom" | "left", number[]> = {
  top: [0, 3, 5, 7],
  right: [1, 3, 6, 7],
  bottom: [2, 3, 5, 7],
  left: [4, 5, 6, 7],
};

/**
 * React port of the vanilla `multitab.example.ts` — a six-tab showcase with
 * styled text samples, a live hue gradient, border layouts, an animated
 * border phase, a bouncing box, title alignment samples and keyboard border
 * toggles. Arrow keys switch tabs; t/r/b/l toggle the demo box borders on the
 * Controls tab.
 */
export function MultitabExample() {
  const renderer = useRuntime();
  const theme = buildTheme(renderer.themeMode ?? DEFAULT_THEME_MODE);
  useCommonDemoKeys();

  const [activeIndex, setActiveIndex] = useState(0);
  const [gradientLines, setGradientLines] = useState("");
  const [borderPhase, setBorderPhase] = useState<number | null>(null);
  const [traveler, setTraveler] = useState({
    x: 3,
    y: 2,
    color: theme.primary,
  });
  const [borderSides, setBorderSides] = useState({
    top: true,
    right: true,
    bottom: true,
    left: true,
  });

  const tabBarRef = useRef<TabSelect | null>(null);
  const activeIndexRef = useRef(activeIndex);
  activeIndexRef.current = activeIndex;

  useEffect(() => {
    renderer.setBackgroundColor(theme.bg);
  }, [renderer, theme.bg]);

  useEffect(() => {
    tabBarRef.current?.focus();
  }, []);

  // Frame updates for the panes that animate (only while their tab is active).
  useEffect(() => {
    let animX = 3;
    let animY = 2;
    let animVX = 15;
    let animVY = 8;
    let phase = 0;
    let lastMs = Date.now();

    const onFrame = (): void => {
      const now = Date.now();
      const deltaMs = now - lastMs;
      lastMs = now;
      const active = activeIndexRef.current;

      if (active === 0) {
        // Animated gradient — one multi-line ANSI string per frame.
        const cols = Math.max(4, renderer.terminalWidth - 46);
        const rows = Math.max(1, renderer.terminalHeight - 26);
        const hueOffset = ((now / 1000) * 60) % 360;
        const lines: string[] = [];
        for (let y = 0; y < rows; y++) {
          const sat = 0.3 + 0.7 * (y / Math.max(1, rows - 1));
          let line = "";
          for (let x = 0; x < cols; x++) {
            const hue = ((x / cols) * 360 + hueOffset) % 360;
            const rgba = hsvToRgb(hue, sat, 1);
            const red = Math.round(rgba.r * 255);
            const green = Math.round(rgba.g * 255);
            const blue = Math.round(rgba.b * 255);
            line += `\u001b[38;2;${red};${green};${blue}m█`;
          }
          lines.push(`${line}\u001b[0m`);
        }
        setGradientLines(lines.join("\n"));
      }

      if (active === 2) {
        const nextPhase = Math.floor(now / 1000) % 8;
        if (nextPhase !== phase) {
          phase = nextPhase;
          setBorderPhase(nextPhase);
        }
      }

      if (active === 3) {
        const delta = Math.min(deltaMs / 1000, 0.05);
        animX += animVX * delta;
        animY += animVY * delta;

        const innerW = Math.max(0, renderer.terminalWidth - 6);
        const innerH = Math.max(0, renderer.terminalHeight - 15);
        const maxX = Math.max(0, innerW - 22);
        const maxY = Math.max(0, innerH - 5);

        if (animX >= maxX) {
          animX = maxX;
          animVX = -Math.abs(animVX);
        } else if (animX <= 0) {
          animX = 0;
          animVX = Math.abs(animVX);
        }

        if (animY >= maxY) {
          animY = maxY;
          animVY = -Math.abs(animVY);
        } else if (animY <= 0) {
          animY = 0;
          animVY = Math.abs(animVY);
        }

        const hue = (now / 200) % 360;
        setTraveler({
          x: Math.round(animX),
          y: Math.round(animY),
          color: rgbaToHex(hsvToRgb(hue, 0.8, 1)),
        });
      }
    };

    renderer.on("frame", onFrame);
    return () => {
      renderer.off("frame", onFrame);
    };
  }, [renderer]);

  // t / r / b / l toggle the demo box borders while the Controls tab is open.
  useKeyboard((key) => {
    if (TAB_TITLES[activeIndex] !== "Controls") {
      return;
    }
    if (key.name === "t") {
      setBorderSides((sides) => ({ ...sides, top: !sides.top }));
    } else if (key.name === "r") {
      setBorderSides((sides) => ({ ...sides, right: !sides.right }));
    } else if (key.name === "b") {
      setBorderSides((sides) => ({ ...sides, bottom: !sides.bottom }));
    } else if (key.name === "l") {
      setBorderSides((sides) => ({ ...sides, left: !sides.left }));
    }
  });

  const animatedBorder =
    borderPhase === null
      ? true
      : getBorderFromSides({
          top: PHASE_SIDES.top.includes(borderPhase),
          right: PHASE_SIDES.right.includes(borderPhase),
          bottom: PHASE_SIDES.bottom.includes(borderPhase),
          left: PHASE_SIDES.left.includes(borderPhase),
        });

  return (
    <box flexDirection="column" width="100%" height="100%" backgroundColor={theme.bg}>
      {/* Header */}
      <box
        height={3}
        flexShrink={0}
        backgroundColor={theme.headerBg}
        border
        borderStyle="double"
        borderColor={theme.borderHighlight}
        title=" BetterTUI — Component Showcase "
        titleAlignment="center"
        alignItems="center"
        justifyContent="flex-start"
        paddingLeft={2}
        paddingRight={2}
      >
        <box flexGrow={1} flexShrink={1} flexDirection="row" alignItems="center" zIndex={1}>
          <text dim fg={theme.textMuted}>
            {"←/→"}
          </text>
          <text fg={theme.textMuted}>{" Navigate Tabs"}</text>
        </box>
        <box flexGrow={0} flexShrink={0} flexDirection="row" alignItems="center" zIndex={1}>
          <text dim fg={theme.textMuted}>
            Ctrl+C
          </text>
          <text fg={theme.textMuted}>{" Exit"}</text>
        </box>
      </box>

      {/* Body — tab bar plus the active tab pane */}
      <box flexDirection="column" flexGrow={1} flexShrink={1}>
        <CoreTabSelect
          host={{ width: "100%", height: 3, flexGrow: 0, flexShrink: 0 }}
          options={{
            options: TAB_OPTIONS,
            selectedIndex: 0,
            width: "100%",
            height: 3,
            flexGrow: 0,
            flexShrink: 0,
            tabWidth: 0,
            minTabWidth: 10,
            tabPadding: 3,
            tabGap: 1,
            selectedBackgroundColor: theme.surfaceHighlight,
            selectedTextColor: theme.bg,
            textColor: theme.text,
            descriptionColor: theme.textMuted,
            backgroundColor: theme.surface,
            showDescription: true,
            showUnderline: true,
            showScrollArrows: false,
          }}
          widgetRef={tabBarRef}
          onSelectionChange={(index) => setActiveIndex(index)}
        />

        {activeIndex === 0 && (
          <box flexDirection="row" flexGrow={1} flexShrink={1} padding={2} gap={2}>
            {/* Text Styles panel */}
            <box
              flexDirection="column"
              flexGrow={0}
              flexShrink={0}
              width={32}
              border
              borderStyle="round"
              borderColor={theme.border}
              backgroundColor={theme.surface}
              title="Text Styles"
              titleAlignment="center"
              padding={2}
              gap={1}
            >
              {TEXT_STYLES.map((style) => (
                <box key={style.label} flexDirection="row" alignItems="center" gap={2}>
                  <text
                    fg={theme.text}
                    zIndex={10}
                    bold={style.bold}
                    italic={style.italic}
                    underline={style.underline}
                    dim={style.dim}
                  >
                    {style.label}
                  </text>
                  <text dim fg={theme.textMuted} zIndex={10}>
                    {style.desc}
                  </text>
                </box>
              ))}
            </box>

            {/* Color Palette / Gradient panel */}
            <box
              flexDirection="column"
              flexGrow={1}
              flexShrink={1}
              border
              borderStyle="round"
              borderColor={theme.border}
              backgroundColor={theme.surface}
              title="Color Palette / Gradient"
              titleAlignment="center"
              padding={2}
              gap={1}
            >
              <box flexDirection="row" flexGrow={0} flexShrink={0} height={1} alignItems="center">
                {Array.from({ length: SPECTRUM_CELLS }, (_, i) => (
                  <text
                    key={i}
                    fg={rgbaToHex(hsvToRgb((i / SPECTRUM_CELLS) * 360, 1, 1))}
                    zIndex={10}
                  >
                    █
                  </text>
                ))}
              </box>
              <box
                flexGrow={1}
                flexShrink={1}
                marginTop={1}
                border
                borderStyle="single"
                borderColor={theme.border}
                backgroundColor={theme.bg}
                overflow="hidden"
              >
                {/* Keyed by content: a multi-line swap that grows cannot go
                    through setText, so the node is recreated each frame. */}
                <text key={gradientLines} flexGrow={1} flexShrink={1} zIndex={5}>
                  {gradientLines}
                </text>
              </box>
            </box>
          </box>
        )}

        {activeIndex === 1 && (
          <box flexDirection="row" flexGrow={1} flexShrink={1} padding={2} gap={2}>
            <box flexDirection="column" flexGrow={1} flexShrink={1} overflow="hidden" gap={1}>
              <box
                flexDirection="column"
                alignItems="center"
                justifyContent="center"
                height={8}
                backgroundColor={theme.surface}
                borderStyle="single"
                borderColor={theme.border}
                title="Single Border"
                titleAlignment="center"
                border
              >
                <text fg={theme.text} zIndex={10}>
                  Classic
                </text>
              </box>
              <box
                flexDirection="column"
                alignItems="center"
                justifyContent="center"
                height={8}
                backgroundColor={theme.surface}
                borderStyle="double"
                borderColor={theme.primary}
                title="Double Border"
                titleAlignment="center"
                border
              >
                <text fg={theme.text} zIndex={10}>
                  Elegant
                </text>
              </box>
            </box>
            <box flexDirection="column" flexGrow={1} flexShrink={1} overflow="hidden" gap={1}>
              <box
                flexDirection="column"
                alignItems="center"
                justifyContent="center"
                height={8}
                backgroundColor={theme.surface}
                borderStyle="round"
                borderColor={theme.success}
                title="Rounded"
                titleAlignment="center"
                border
              >
                <text fg={theme.text} zIndex={10}>
                  Modern
                </text>
              </box>
              <box
                flexDirection="column"
                alignItems="center"
                justifyContent="center"
                height={8}
                backgroundColor={theme.surface}
                borderStyle="thick"
                borderColor={theme.warning}
                title="Thick"
                titleAlignment="center"
                border
              >
                <text fg={theme.text} zIndex={10}>
                  Bold
                </text>
              </box>
            </box>
          </box>
        )}

        {activeIndex === 2 && (
          <box flexDirection="column" flexGrow={1} flexShrink={1} padding={2} gap={2}>
            <box flexDirection="row" flexShrink={1} flexWrap="wrap" gap={2}>
              {BORDER_SAMPLES.map((sample) => (
                <box
                  key={sample.id}
                  flexDirection="column"
                  alignItems="center"
                  justifyContent="center"
                  width={14}
                  height={6}
                  backgroundColor={theme.surface}
                  borderStyle={sample.style}
                  borderColor={theme[sample.color]}
                  title={sample.name}
                  titleAlignment="center"
                  border
                />
              ))}
            </box>
            <box
              key={borderPhase === null ? "all" : `phase-${borderPhase}`}
              flexDirection="column"
              alignItems="center"
              justifyContent="center"
              flexGrow={1}
              flexShrink={1}
              backgroundColor={theme.surface}
              borderStyle="double"
              borderColor={theme.borderHighlight}
              title="Animated Borders"
              titleAlignment="center"
              border={animatedBorder}
            >
              <text key={`Phase: ${(borderPhase ?? 0) + 1}/8`} fg={theme.textMuted} zIndex={10}>
                {`Phase: ${(borderPhase ?? 0) + 1}/8`}
              </text>
            </box>
          </box>
        )}

        {activeIndex === 3 && (
          <box flexDirection="column" flexGrow={1} flexShrink={1} padding={2} gap={2}>
            <box
              position="relative"
              flexGrow={1}
              flexShrink={1}
              overflow="hidden"
              border
              borderStyle="round"
              borderColor={theme.border}
              backgroundColor={theme.surface}
            >
              <box
                position="absolute"
                layout={{ left: traveler.x, top: traveler.y }}
                width={22}
                height={5}
                flexDirection="column"
                alignItems="center"
                justifyContent="center"
                backgroundColor={traveler.color}
                borderStyle="round"
                borderColor={theme.borderHighlight}
                border
              >
                <text bold fg={theme.bg} zIndex={10}>
                  Moving Box
                </text>
              </box>
            </box>
          </box>
        )}

        {activeIndex === 4 && (
          <box
            flexDirection="column"
            flexGrow={1}
            flexShrink={1}
            padding={2}
            gap={2}
            alignItems="center"
            justifyContent="center"
          >
            <text fg={theme.textMuted} zIndex={10}>
              Title alignment options for bordered boxes:
            </text>
            <box flexDirection="row" gap={2} marginTop={1}>
              {TITLE_ALIGNMENTS.map(({ align, color }) => (
                <box
                  key={align}
                  flexDirection="column"
                  alignItems="center"
                  justifyContent="center"
                  width={20}
                  height={5}
                  backgroundColor={theme.surface}
                  borderStyle="round"
                  borderColor={theme[color]}
                  title={`${align.charAt(0).toUpperCase()}${align.slice(1)}`}
                  titleAlignment={align}
                  border
                />
              ))}
            </box>
          </box>
        )}

        {activeIndex === 5 && (
          <box flexDirection="row" flexGrow={1} flexShrink={1} padding={2} gap={2}>
            <box flexDirection="column" flexGrow={1} flexShrink={1} gap={1}>
              <box
                key={`${borderSides.top}-${borderSides.right}-${borderSides.bottom}-${borderSides.left}`}
                flexDirection="column"
                alignItems="center"
                justifyContent="center"
                flexGrow={1}
                backgroundColor={theme.surface}
                borderStyle="double"
                borderColor={theme.borderHighlight}
                border={getBorderFromSides(borderSides)}
              >
                <text fg={theme.text} zIndex={10}>
                  Border Demo
                </text>
              </box>
            </box>
            <box
              flexDirection="column"
              flexGrow={0}
              flexShrink={0}
              width={28}
              gap={1}
              padding={1}
              border
              borderStyle="round"
              borderColor={theme.border}
              backgroundColor={theme.surface}
              title="Keyboard Controls"
              titleAlignment="center"
            >
              {BORDER_CONTROLS.map(([label, description]) => (
                <box key={label} flexDirection="row" gap={2} alignItems="center">
                  <text bold fg={theme.primary} zIndex={10}>
                    {label.toUpperCase()}
                  </text>
                  <text fg={theme.textMuted} zIndex={10}>
                    {description}
                  </text>
                </box>
              ))}
            </box>
          </box>
        )}
      </box>

      {/* Footer */}
      <box
        height={3}
        flexShrink={0}
        backgroundColor={theme.footerBg}
        border
        borderStyle="single"
        borderColor={theme.border}
        alignItems="center"
        justifyContent="center"
      >
        <box flexDirection="row" alignItems="center" zIndex={1}>
          <text fg={theme.primary}>●</text>
          <text fg={theme.footerFg}>{" Multi-Tab Demo  "}</text>
          <text fg={theme.textMuted}>│</text>
          <text fg={theme.footerFg}>{"  "}</text>
          <text dim fg={theme.textMuted}>
            {"← →"}
          </text>
          <text fg={theme.footerFg}>{" navigate  "}</text>
          <text fg={theme.textMuted}>│</text>
          <text fg={theme.footerFg}>{"  "}</text>
          <text dim fg={theme.textMuted}>
            Ctrl+C
          </text>
          <text fg={theme.footerFg}>{" exit  "}</text>
          <text fg={theme.textMuted}>{"│ v1.0.0"}</text>
        </box>
      </box>
    </box>
  );
}

export default MultitabExample;
