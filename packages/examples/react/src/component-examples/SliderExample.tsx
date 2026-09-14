import type { RawMouseEvent, Slider } from "@bettertui/core";
import { useKeyboard, useRuntime } from "@bettertui/react";
import { useEffect, useRef, useState } from "react";
import { useCommonDemoKeys } from "../lib/useCommonDemoKeys";
import { CoreSlider } from "../widgets";

// ── Types ──────────────────────────────────────────────────────────────────────

interface SliderRegion {
  slider: Slider;
  orientation: "horizontal" | "vertical";
  trackLength: number;
  /** Absolute X of the track start. */
  trackX: number;
  /** Absolute Y of the track start (top for vertical). */
  trackY: number;
  /** Width of the clickable region. */
  hitWidth: number;
  /** Height of the clickable region. */
  hitHeight: number;
}

interface DragState {
  region: SliderRegion;
  startX: number;
  startY: number;
  startValue: number;
}

// ── Layout constants (must match the layout built in SliderExample) ──────────
const ROOT_PAD = 2;
const ROOT_GAP = 2;
const LABEL_WIDTH = 12;
const ROW_GAP = 2;
const H_SLIDER_WIDTH = 40;
const VERT_HEIGHT = 12;
const VERT_GAP = 4;

const HEADER_FG = "#7aa2f7";
const SEPARATOR_FG = "#414868";
const LABEL_FG = "#a9b1d6";
const VERT_LABEL_FG = "#565f89";
const TRACK_BG = "#333333";

const SLIDER_DEFS = [
  { label: "Volume", min: 0, max: 100, value: 60, step: 1, color: "#7aa2f7" },
  {
    label: "Brightness",
    min: 0,
    max: 100,
    value: 80,
    step: 5,
    color: "#9ece6a",
  },
  { label: "Contrast", min: -50, max: 50, value: 0, step: 1, color: "#e0af68" },
  { label: "Opacity", min: 0, max: 1, value: 0.8, step: 0.1, color: "#bb9af7" },
] as const;

const VERT_COLORS = ["#f7768e", "#e0af68", "#9ece6a"] as const;
const VERT_LABELS = ["R", "G", "B"] as const;
const VERT_INIT = [200, 150, 100] as const;

// ── Helpers ────────────────────────────────────────────────────────────────────

function formatValue(val: number, maxVal: number): string {
  return maxVal === 1 ? val.toFixed(1) : String(Math.round(val));
}

/** Write an OSC 22 cursor-shape sequence. */
function setCursorPointer(pointerRef: { current: boolean }, enabled: boolean): void {
  if (enabled === pointerRef.current) return;
  pointerRef.current = enabled;
  process.stdout.write(enabled ? "\x1b]22;pointer\x07" : "\x1b]22;default\x07");
}

/** Hit-test (x, y) against stored slider regions. */
function hitSlider(regions: SliderRegion[], x: number, y: number): SliderRegion | null {
  for (const region of regions) {
    if (
      x >= region.trackX &&
      x < region.trackX + region.hitWidth &&
      y >= region.trackY &&
      y < region.trackY + region.hitHeight
    ) {
      return region;
    }
  }
  return null;
}

function focusSlider(
  regions: SliderRegion[],
  activeIndexRef: { current: number },
  index: number,
): void {
  regions[activeIndexRef.current]?.slider.blur();
  activeIndexRef.current = Math.max(0, Math.min(index, regions.length - 1));
  regions[activeIndexRef.current]?.slider.focus();
}

/**
 * React port of the vanilla `slider.example.ts` — four horizontal sliders and
 * three vertical colour sliders with tab focus cycling, click/drag and scroll
 * wheel mouse control, and live value readouts.
 */
export function SliderExample() {
  const renderer = useRuntime();
  const [values, setValues] = useState<number[]>(SLIDER_DEFS.map((def) => def.value));

  const hRefs = useRef<Array<{ current: Slider | null }>>([]);
  if (hRefs.current.length !== SLIDER_DEFS.length) {
    hRefs.current = SLIDER_DEFS.map(() => ({ current: null }));
  }
  const vRefs = useRef<Array<{ current: Slider | null }>>([]);
  if (vRefs.current.length !== VERT_LABELS.length) {
    vRefs.current = VERT_LABELS.map(() => ({ current: null }));
  }

  const regionsRef = useRef<SliderRegion[]>([]);
  const activeIndexRef = useRef(0);
  const dragRef = useRef<DragState | null>(null);
  const pointerRef = useRef(false);

  useCommonDemoKeys();

  useKeyboard((key) => {
    if (key.name === "tab") {
      key.preventDefault();
      focusSlider(
        regionsRef.current,
        activeIndexRef,
        key.shift ? activeIndexRef.current - 1 : activeIndexRef.current + 1,
      );
    }
  });

  useEffect(() => {
    renderer.setBackgroundColor("#1a1b26");

    // Enable terminal mouse reporting: all-motion (1003) + SGR encoding (1006)
    process.stdout.write("\x1b[?1003h\x1b[?1006h");

    // ── Build hit regions — Y tracking mirrors the JSX layout below ─────────
    // Header: pad(2) + header(1) + gap(2) + separator(1) + gap(2) = 8
    const regions: SliderRegion[] = [];
    let currentY = ROOT_PAD + 1 + ROOT_GAP + 1 + ROOT_GAP;

    for (let i = 0; i < SLIDER_DEFS.length; i++) {
      const slider = hRefs.current[i]?.current;
      if (slider) {
        regions.push({
          slider,
          orientation: "horizontal",
          trackLength: H_SLIDER_WIDTH - 2,
          trackX: ROOT_PAD + LABEL_WIDTH + ROW_GAP,
          trackY: currentY,
          hitWidth: H_SLIDER_WIDTH,
          hitHeight: 1,
        });
      }
      // Advance Y: row height(1) + marginBottom(1) + gap(2) = 4
      currentY += 1 + 1 + ROOT_GAP;
    }

    // After the last horizontal row, currentY points at the "Vertical sliders"
    // label; vertLabel(1) + gap(2) → the vert row starts at currentY + 3, and
    // the columns are bottom-aligned in a 15-row box so the slider tops sit
    // one row below that.
    const vertRowY = currentY + 1 + ROOT_GAP;
    for (let i = 0; i < VERT_LABELS.length; i++) {
      const slider = vRefs.current[i]?.current;
      if (slider) {
        regions.push({
          slider,
          orientation: "vertical",
          trackLength: VERT_HEIGHT - 2,
          trackX: ROOT_PAD + i * (1 + VERT_GAP),
          trackY: vertRowY + 1,
          hitWidth: 1,
          hitHeight: VERT_HEIGHT,
        });
      }
    }
    regionsRef.current = regions;

    // ── Mouse event handler ─────────────────────────────────────────────────
    const handleMouse = (event: RawMouseEvent): void => {
      const { x, y, type, button } = event;
      const isLeftButton = button === 0;

      switch (type) {
        case "move": {
          setCursorPointer(pointerRef, hitSlider(regions, x, y) !== null);
          break;
        }

        case "down": {
          if (!isLeftButton) break;
          const hit = hitSlider(regions, x, y);
          if (!hit) break;

          const regionIndex = regions.indexOf(hit);
          if (regionIndex >= 0) focusSlider(regions, activeIndexRef, regionIndex);

          // Click-to-jump: map click position onto value range
          let fraction: number;
          if (hit.orientation === "horizontal") {
            const clickOffset = x - hit.trackX;
            fraction = Math.max(0, Math.min(1, clickOffset / Math.max(1, hit.trackLength - 1)));
          } else {
            const clickOffset = y - hit.trackY;
            fraction = 1 - Math.max(0, Math.min(1, clickOffset / Math.max(1, hit.trackLength - 1)));
          }
          hit.slider.value = hit.slider.min + fraction * (hit.slider.max - hit.slider.min);

          dragRef.current = {
            region: hit,
            startX: x,
            startY: y,
            startValue: hit.slider.value,
          };
          setCursorPointer(pointerRef, true);
          break;
        }

        case "drag": {
          const drag = dragRef.current;
          if (!isLeftButton || !drag) break;
          const { region, startY, startValue } = drag;
          const sl = region.slider;

          if (region.orientation === "horizontal") {
            const clickOffset = x - region.trackX;
            const fraction = Math.max(
              0,
              Math.min(1, clickOffset / Math.max(1, region.trackLength - 1)),
            );
            sl.value = sl.min + fraction * (sl.max - sl.min);
          } else {
            const delta = startY - y;
            const perRow = (sl.max - sl.min) / Math.max(1, region.trackLength - 1);
            sl.value = startValue + delta * perRow;
          }

          setCursorPointer(pointerRef, true);
          break;
        }

        case "up": {
          dragRef.current = null;
          setCursorPointer(pointerRef, hitSlider(regions, x, y) !== null);
          break;
        }

        case "drag-end": {
          dragRef.current = null;
          setCursorPointer(pointerRef, false);
          break;
        }

        case "scroll": {
          const hit = hitSlider(regions, x, y);
          if (!hit) break;
          const dir = event.scroll?.direction;
          const sl = hit.slider;
          if (hit.orientation === "horizontal") {
            if (dir === "right") sl.value += sl.step;
            else if (dir === "left") sl.value -= sl.step;
          } else {
            if (dir === "up") sl.value += sl.step;
            else if (dir === "down") sl.value -= sl.step;
          }
          break;
        }

        default:
          break;
      }
    };

    renderer.keyInput.on("mouse", handleMouse);
    focusSlider(regions, activeIndexRef, 0);

    return () => {
      renderer.keyInput.off("mouse", handleMouse);
      // Disable mouse reporting and reset cursor
      process.stdout.write("\x1b[?1003l\x1b[?1006l");
      setCursorPointer(pointerRef, false);
      dragRef.current = null;
    };
  }, [renderer]);

  return (
    <box flexDirection="column" width="100%" height="100%" padding={ROOT_PAD} gap={ROOT_GAP}>
      <text height={1} flexShrink={0} bold fg={HEADER_FG}>
        Slider Component Example
      </text>
      <text height={1} flexShrink={0} fg={SEPARATOR_FG}>
        {"─".repeat(60)}
      </text>

      {/* ── Horizontal sliders ─────────────────────────────────────────────── */}
      {SLIDER_DEFS.map((def, index) => (
        <box
          key={def.label}
          flexDirection="row"
          gap={ROW_GAP}
          alignItems="center"
          flexShrink={0}
          marginBottom={1}
        >
          <text width={LABEL_WIDTH} fg={LABEL_FG}>{`${def.label}:`}</text>
          <CoreSlider
            options={{
              orientation: "horizontal",
              width: H_SLIDER_WIDTH,
              height: 1,
              min: def.min,
              max: def.max,
              value: def.value,
              step: def.step,
              thumbColor: def.color,
              activeTrackColor: def.color,
              trackColor: TRACK_BG,
            }}
            widgetRef={hRefs.current[index]}
            onChange={(val) => setValues((prev) => prev.map((v, i) => (i === index ? val : v)))}
          />
          <text width={8} fg={def.color}>
            {formatValue(values[index] ?? def.value, def.max)}
          </text>
        </box>
      ))}

      {/* ── Vertical sliders ───────────────────────────────────────────────── */}
      <text height={1} flexShrink={0} fg={VERT_LABEL_FG}>
        Vertical sliders
      </text>
      <box flexDirection="row" gap={VERT_GAP} alignItems="flex-end" height={15} flexShrink={0}>
        {VERT_LABELS.map((label, index) => (
          <box key={label} flexDirection="column" alignItems="center" gap={1}>
            <CoreSlider
              options={{
                orientation: "vertical",
                width: 1,
                height: VERT_HEIGHT,
                min: 0,
                max: 255,
                value: VERT_INIT[index],
                step: 5,
                thumbColor: VERT_COLORS[index],
                activeTrackColor: VERT_COLORS[index],
                trackColor: TRACK_BG,
              }}
              widgetRef={vRefs.current[index]}
            />
            <text textAlign="center" fg={VERT_COLORS[index]}>
              {label}
            </text>
          </box>
        ))}
      </box>

      {/* ── Navigation hint ────────────────────────────────────────────────── */}
      <text height={1} flexShrink={0} fg={SEPARATOR_FG}>
        {
          "Tab/Shift+Tab switch focus  ·  ←→ / ↑↓ adjust  ·  Click or drag slider  ·  Scroll wheel  ·  Ctrl+C quit"
        }
      </text>
    </box>
  );
}

export default SliderExample;
