import {
  type Input,
  InputEvents,
  type RawMouseEvent,
  Select,
  type SelectOption,
} from "@bettertui/core";
import { useKeyboard, useRuntime } from "@bettertui/react";
import { useEffect, useRef, useState } from "react";
import { useCommonDemoKeys } from "../lib/useCommonDemoKeys";
import { CoreInput, CoreSelect } from "../widgets";

// ── Layout height constants ────────────────────────────────────────────────────
//
// Each constant is the TOTAL outer height of that panel (border included).
const HEADER_HEIGHT = 3;
const PREVIEW_HEIGHT = 4;
const INPUT_CONTAINER_HEIGHT = 6;
const FOOTER_HEIGHT = 3;

const FOCUS_NAMES = ["Color Select", "Size Select", "Text Input"] as const;

const colorOptions: SelectOption[] = [
  {
    name: "Crimson",
    description: "Bold, passionate red — #dc2626",
    value: "#dc2626",
  },
  {
    name: "Sapphire",
    description: "Deep professional blue — #2563eb",
    value: "#2563eb",
  },
  {
    name: "Emerald",
    description: "Fresh natural green — #059669",
    value: "#059669",
  },
  {
    name: "Amber",
    description: "Warm energetic gold — #d97706",
    value: "#d97706",
  },
  {
    name: "Violet",
    description: "Creative regal purple — #7c3aed",
    value: "#7c3aed",
  },
  {
    name: "Coral",
    description: "Friendly vivid orange — #ea580c",
    value: "#ea580c",
  },
  {
    name: "Rose",
    description: "Soft romantic pink — #db2777",
    value: "#db2777",
  },
  {
    name: "Teal",
    description: "Calm oceanic cyan — #0891b2",
    value: "#0891b2",
  },
  {
    name: "Slate",
    description: "Neutral cool grey — #475569",
    value: "#475569",
  },
  {
    name: "Lime",
    description: "Vibrant electric green — #65a30d",
    value: "#65a30d",
  },
];

const sizeOptions: SelectOption[] = [
  { name: "Tiny", description: "Compact: 8px — dense dashboards", value: 8 },
  {
    name: "Small",
    description: "Readable: 10px — secondary content",
    value: 10,
  },
  { name: "Regular", description: "Standard: 12px — default body", value: 12 },
  { name: "Medium", description: "Comfortable: 14px — body copy", value: 14 },
  { name: "Large", description: "Prominent: 16px — headlines", value: 16 },
  { name: "XL", description: "Display: 20px — section headings", value: 20 },
  { name: "XXL", description: "Hero: 24px — major titles", value: 24 },
];

/**
 * Compute the explicit height the Select widgets need.
 *
 * Overhead: HEADER + PREVIEW + INPUT_CONTAINER + FOOTER fixed panel rows plus
 * the 2 rows of the color/size select box borders.
 */
function calcSelectHeight(terminalHeight: number): number {
  const fixed = HEADER_HEIGHT + PREVIEW_HEIGHT + INPUT_CONTAINER_HEIGHT + FOOTER_HEIGHT;
  return Math.max(4, terminalHeight - fixed - 2);
}

/**
 * Map a click position to a focusable-element index:
 *   0 → colorSelect, 1 → sizeSelect, 2 → textInput, -1 → non-focusable zone.
 */
function zoneForPosition(w: number, h: number, x: number, y: number): number {
  const selectTop = HEADER_HEIGHT;
  const selectBottom = h - PREVIEW_HEIGHT - INPUT_CONTAINER_HEIGHT - FOOTER_HEIGHT;
  const inputTop = selectBottom + PREVIEW_HEIGHT;
  const inputBottom = inputTop + INPUT_CONTAINER_HEIGHT;

  if (y >= selectTop && y < selectBottom) {
    return x < Math.floor(w / 2) ? 0 : 1;
  }
  if (y >= inputTop && y < inputBottom) {
    return 2;
  }
  return -1;
}

/**
 * React port of the vanilla `inputSelectLayout.example.ts` — a header, two
 * side-by-side selects, a live preview panel, a text input and a footer.
 * Tab / Shift+Tab cycle focus, mouse clicks focus a zone and wheel scrolling
 * scrolls the focused select; the preview and counters update live.
 */
export function InputSelectLayoutExample() {
  const renderer = useRuntime();
  const [activeIndex, setActiveIndex] = useState(0);
  const [colorIdx, setColorIdx] = useState(0);
  const [sizeIdx, setSizeIdx] = useState(0);
  const [inputValue, setInputValue] = useState("");
  const [termHeight, setTermHeight] = useState(() => renderer.terminalHeight);

  const colorSelectRef = useRef<Select | null>(null);
  const sizeSelectRef = useRef<Select | null>(null);
  const inputRef = useRef<Input | null>(null);
  const activeIndexRef = useRef(0);
  useCommonDemoKeys();

  const widgetRefs = [colorSelectRef, sizeSelectRef, inputRef];

  const focusIndex = (idx: number): void => {
    const len = widgetRefs.length;
    const next = ((idx % len) + len) % len;
    activeIndexRef.current = next;
    for (const ref of widgetRefs) {
      ref.current?.blur();
    }
    widgetRefs[next]?.current?.focus();
    setActiveIndex(next);
  };

  // Initial focus on the color select (vanilla run() calls focusIndex(0)).
  useEffect(() => {
    colorSelectRef.current?.focus();
  }, []);

  // Keyboard: Tab / Shift+Tab cycles focus between the three widgets.
  useKeyboard((key) => {
    if (key.name === "tab") {
      focusIndex(activeIndexRef.current + (key.shift ? -1 : 1));
    }
  });

  // Mouse: click focuses a zone, wheel scrolls the focused select.
  useEffect(() => {
    const mouseHandler = (event: RawMouseEvent): void => {
      if (event.type === "down") {
        const zone = zoneForPosition(
          renderer.terminalWidth,
          renderer.terminalHeight,
          event.x,
          event.y,
        );
        if (zone >= 0) {
          focusIndex(zone);
        }
        return;
      }
      if (event.type === "scroll" && event.scroll) {
        const focused = widgetRefs[activeIndexRef.current]?.current;
        if (focused instanceof Select) {
          if (event.scroll.direction === "up") {
            focused.moveUp(event.scroll.delta);
          } else if (event.scroll.direction === "down") {
            focused.moveDown(event.scroll.delta);
          }
        }
      }
    };
    renderer.keyInput.on("mouse", mouseHandler);
    process.stdout.write("\x1b[?1000h\x1b[?1006h");
    return () => {
      renderer.keyInput.off("mouse", mouseHandler);
      process.stdout.write("\x1b[?1006l\x1b[?1000l");
    };
  }, [renderer]);

  // Resize keeps the explicit select heights in sync with the terminal.
  useEffect(() => {
    const onResize = () => {
      setTermHeight(renderer.terminalHeight);
    };
    renderer.on("resize", onResize);
    return () => {
      renderer.off("resize", onResize);
    };
  }, [renderer]);

  // Commit (blur/enter) re-syncs the input value like the vanilla CHANGE
  // subscription; live typing arrives through onInput below.
  useEffect(() => {
    const input = inputRef.current;
    if (!input) {
      return;
    }
    const onChange = () => {
      setInputValue(input.value);
    };
    input.on(InputEvents.CHANGE, onChange);
    return () => {
      input.off(InputEvents.CHANGE, onChange);
    };
  }, []);

  const selectHeight = calcSelectHeight(termHeight);

  // ── Derived preview / header / label state ────────────────────────────────
  const color = colorOptions[colorIdx];
  const size = sizeOptions[sizeIdx];
  const colorHex = (color?.value as string | undefined) ?? "#e2e8f0";
  const colorName = color?.name ?? "—";
  const sizeName = size?.name ?? "—";
  const sizePx = (size?.value as number | undefined) ?? 12;
  const sampleText = inputValue.trim() || "Type something below to see it styled here…";

  const remaining = 80 - inputValue.length;
  const filled = Math.round((inputValue.length / 80) * 20);
  const bar = "█".repeat(filled);
  const empty = "░".repeat(20 - filled);
  const focusName = FOCUS_NAMES[activeIndex] ?? "—";

  return (
    <box flexDirection="column" width="100%" height="100%">
      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <box
        height={HEADER_HEIGHT}
        flexGrow={0}
        flexShrink={0}
        flexDirection="row"
        backgroundColor="#1e3a5f"
        border
        borderStyle="single"
        borderColor="#2563eb"
        overflow="hidden"
        paddingLeft={1}
        zIndex={0}
      >
        <text bold fg="#ffffff" zIndex={1}>
          {" INPUT & SELECT LAYOUT"}
        </text>
        <text fg="#94a3b8" zIndex={1}>
          {"   focus: "}
        </text>
        <text fg="#38bdf8" zIndex={1} key={focusName}>
          {focusName}
        </text>
      </box>

      {/* ── Select area ────────────────────────────────────────────────────── */}
      <box
        flexDirection="row"
        flexGrow={1}
        flexShrink={1}
        minHeight={8}
        overflow="hidden"
        zIndex={0}
      >
        <box
          flexGrow={1}
          flexShrink={1}
          overflow="hidden"
          paddingLeft={1}
          paddingRight={1}
          backgroundColor="#0a0f1e"
          border
          borderStyle="round"
          borderColor={activeIndex === 0 ? "#3b82f6" : "#334155"}
          title=" Color "
          titleAlignment="center"
          zIndex={0}
        >
          <CoreSelect
            widgetRef={colorSelectRef}
            height={selectHeight}
            host={{ flexGrow: 1, flexShrink: 1 }}
            options={{
              width: "100%",
              height: selectHeight,
              flexGrow: 1,
              flexShrink: 1,
              options: colorOptions,
              backgroundColor: "#0d1525",
              focusedBackgroundColor: "#111827",
              textColor: "#94a3b8",
              focusedTextColor: "#e2e8f0",
              selectedBackgroundColor: "#1d4ed8",
              selectedTextColor: "#ffffff",
              descriptionColor: "#475569",
              selectedDescriptionColor: "#93c5fd",
              showScrollIndicator: true,
              wrapSelection: true,
              showDescription: true,
              showSelectionIndicator: false,
              itemSpacing: 1,
              fastScrollStep: 3,
              zIndex: 1,
            }}
            onSelectionChange={(index) => setColorIdx(index)}
            onSelect={(index) => setColorIdx(index)}
          />
        </box>

        <box
          flexGrow={1}
          flexShrink={1}
          overflow="hidden"
          paddingLeft={1}
          paddingRight={1}
          backgroundColor="#0a0f1e"
          border
          borderStyle="round"
          borderColor={activeIndex === 1 ? "#059669" : "#334155"}
          title=" Size "
          titleAlignment="center"
          zIndex={0}
        >
          <CoreSelect
            widgetRef={sizeSelectRef}
            height={selectHeight}
            host={{ flexGrow: 1, flexShrink: 1 }}
            options={{
              width: "100%",
              height: selectHeight,
              flexGrow: 1,
              flexShrink: 1,
              options: sizeOptions,
              backgroundColor: "#0d1525",
              focusedBackgroundColor: "#111827",
              textColor: "#94a3b8",
              focusedTextColor: "#e2e8f0",
              selectedBackgroundColor: "#065f46",
              selectedTextColor: "#ffffff",
              descriptionColor: "#475569",
              selectedDescriptionColor: "#6ee7b7",
              showScrollIndicator: true,
              wrapSelection: false,
              showDescription: true,
              showSelectionIndicator: false,
              itemSpacing: 1,
              fastScrollStep: 3,
              zIndex: 1,
            }}
            onSelectionChange={(index) => setSizeIdx(index)}
            onSelect={(index) => setSizeIdx(index)}
          />
        </box>
      </box>

      {/* ── Preview ────────────────────────────────────────────────────────── */}
      <box
        flexGrow={0}
        flexShrink={0}
        backgroundColor="#0d1525"
        border
        borderStyle="single"
        borderColor="#1e293b"
        title=" Preview "
        titleAlignment="left"
        overflow="hidden"
        zIndex={0}
      >
        <box flexDirection="column" flexGrow={1} flexShrink={1}>
          <box flexDirection="row" flexShrink={0}>
            <text fg="#475569">{" Preview |"}</text>
            <text fg="#64748b">{" color:"}</text>
            <text fg={colorHex} key={colorName}>{` ${colorName}`}</text>
            <text fg="#475569">{` (${colorHex})`}</text>
            <text fg="#64748b">{"   size:"}</text>
            <text fg="#facc15" key={sizeName}>{` ${sizeName}`}</text>
            <text fg="#475569" key={String(sizePx)}>{` (${sizePx}px)`}</text>
          </box>
          <text bold fg={colorHex} flexShrink={0} key={sampleText}>
            {sampleText}
          </text>
        </box>
      </box>

      {/* ── Input container ────────────────────────────────────────────────── */}
      <box
        height={INPUT_CONTAINER_HEIGHT}
        flexGrow={0}
        flexShrink={0}
        flexDirection="column"
        backgroundColor="#060d1a"
        border
        borderStyle="single"
        borderColor="#1e293b"
        title=" Text Input "
        titleAlignment="left"
        overflow="hidden"
        zIndex={0}
      >
        <box flexDirection="row" flexGrow={0} flexShrink={0}>
          {inputValue.length === 0 ? (
            <text fg="#94a3b8">{"  Enter text:"}</text>
          ) : (
            <>
              <text fg="#94a3b8">{"  Enter text:  "}</text>
              <text fg="#22d3ee" key={`${inputValue.length}/80`}>{`${inputValue.length}/80`}</text>
              <text fg="#3b82f6" key={filled}>
                {bar}
              </text>
              <text fg="#1e293b" key={20 - filled}>
                {empty}
              </text>
              <text
                fg={remaining > 0 ? "#64748b" : "#ef4444"}
                key={remaining}
              >{`  ${remaining} remaining`}</text>
            </>
          )}
        </box>
        <box
          height={3}
          flexGrow={0}
          flexShrink={0}
          marginLeft={1}
          marginRight={1}
          overflow="hidden"
          backgroundColor="transparent"
          border
          borderStyle="round"
          borderColor={activeIndex === 2 ? "#facc15" : "#334155"}
        >
          <CoreInput
            widgetRef={inputRef}
            host={{ flexGrow: 1, flexShrink: 1 }}
            options={{
              width: "100%",
              height: 1,
              placeholder: "Type something and watch the preview update…",
              backgroundColor: "#060d1a",
              focusedBackgroundColor: "#0f1f35",
              textColor: "#e2e8f0",
              focusedTextColor: "#ffffff",
              placeholderColor: "#334155",
              cursorColor: "#facc15",
              maxLength: 80,
              flexGrow: 1,
              flexShrink: 1,
              zIndex: 1,
            }}
            onInput={(value) => setInputValue(value)}
          />
        </box>
      </box>

      {/* ── Footer ─────────────────────────────────────────────────────────── */}
      <box
        height={FOOTER_HEIGHT}
        flexGrow={0}
        flexShrink={0}
        backgroundColor="#0f172a"
        border
        borderStyle="single"
        borderColor="#1e293b"
        overflow="hidden"
        paddingLeft={1}
        zIndex={0}
      >
        <text fg="#64748b" flexGrow={1} flexShrink={1} zIndex={1}>
          {"TAB next  SHIFT+TAB prev  ↑↓/jk navigate  ENTER select  MOUSE click·scroll  ESC back"}
        </text>
      </box>
    </box>
  );
}

export default InputSelectLayoutExample;
