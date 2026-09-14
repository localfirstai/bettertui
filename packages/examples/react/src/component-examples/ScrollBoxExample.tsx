import type { CliRenderer, ScrollBox } from "@bettertui/core";
import { Box, Text } from "@bettertui/core";
import { useKeyboard, useRuntime } from "@bettertui/react";
import { useEffect, useRef } from "react";
import { useCommonDemoKeys } from "../lib/useCommonDemoKeys";
import { CoreScrollBox } from "../widgets";

const HEADER_FG = "#7aa2f7";
const BORDER_FG = "#414868";
const FOCUSED_BORDER_FG = "#7aa2f7";
const INDEX_FG = "#565f89";
const NAME_FG = "#c0caf5";
const DESC_FG = "#a9b1d6";
const HEADER_BG = "#292e42";
const ROW_BG_EVEN = "#24283b";
const ROW_BG_ODD = "#1a1b26";

const STATUS_COLORS = ["#9ece6a", "#e0af68", "#f7768e"] as const;
const STATUSES = ["Active", "Pending", "Error"] as const;
const INITIAL_ROWS = 50;

/** Build one alternating-colour table row for the scroll list. */
function makeRow(r: CliRenderer, index: number): Box {
  const isEven = index % 2 === 0;
  const row = new Box(r, {
    flexDirection: "row",
    gap: 2,
    paddingX: 1,
    paddingY: 0,
    backgroundColor: isEven ? ROW_BG_EVEN : ROW_BG_ODD,
  });

  const indexCell = new Text(r, {
    content: String(index + 1).padStart(4, " "),
    width: 4,
    fg: INDEX_FG,
  });
  const nameCell = new Text(r, {
    content: `Item ${index + 1}`,
    width: 18,
    fg: NAME_FG,
  });
  const si = index % 3;
  const statusCell = new Text(r, {
    content: STATUSES[si] ?? "Active",
    width: 10,
    fg: STATUS_COLORS[si] ?? "#9ece6a",
  });
  const descCell = new Text(r, {
    content: `Description for item ${index + 1}`,
    fg: DESC_FG,
  });

  row.add(indexCell);
  row.add(nameCell);
  row.add(statusCell);
  row.add(descCell);

  return row;
}

/**
 * React port of the vanilla `scrollBox.example.ts` — a striped 50-row table
 * inside a scrollable viewport. Arrows/PgUp/PgDn/Home/End scroll, and "a"
 * appends another row at the bottom.
 */
export function ScrollBoxExample() {
  const renderer = useRuntime();
  const scrollRef = useRef<ScrollBox | null>(null);
  const itemCountRef = useRef(0);

  useCommonDemoKeys();

  useEffect(() => {
    renderer.setBackgroundColor("#1a1b26");
  }, [renderer]);

  // Rows live inside the ScrollBox widget's content box, so they are managed
  // imperatively through the widget ref (the bridge destroys the whole
  // subtree on unmount).
  useEffect(() => {
    const scrollBox = scrollRef.current;
    if (!scrollBox) return;
    for (let i = 0; i < INITIAL_ROWS; i++) {
      scrollBox.add(makeRow(renderer, itemCountRef.current));
      itemCountRef.current++;
    }
    scrollBox.focus();
  }, [renderer]);

  useKeyboard((key) => {
    if (key.name === "a") {
      const scrollBox = scrollRef.current;
      if (!scrollBox) return;
      scrollBox.add(makeRow(renderer, itemCountRef.current));
      itemCountRef.current++;
    }
  });

  return (
    <box flexDirection="column" width="100%" height="100%" padding={1} gap={1}>
      <text height={1} flexShrink={0} bold fg={HEADER_FG}>
        ScrollBox Component Example
      </text>

      {/* Column headers */}
      <box
        flexDirection="row"
        gap={2}
        paddingLeft={1}
        paddingRight={1}
        backgroundColor={HEADER_BG}
        flexShrink={0}
        height={1}
      >
        <text width={4} fg={HEADER_FG}>
          {"   #"}
        </text>
        <text width={18} fg={HEADER_FG}>
          Name
        </text>
        <text width={10} fg={HEADER_FG}>
          Status
        </text>
        <text fg={HEADER_FG}>Description</text>
      </box>

      {/* Scrollable list */}
      <CoreScrollBox
        host={{ flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 0 }}
        options={{
          flexGrow: 1,
          flexShrink: 1,
          flexBasis: 0,
          minHeight: 0,
          scrollY: true,
          border: true,
          borderStyle: "single",
          borderColor: BORDER_FG,
          focusedBorderColor: FOCUSED_BORDER_FG,
        }}
        widgetRef={scrollRef}
      />

      {/* Footer controls */}
      <box flexDirection="row" gap={2} flexShrink={0} height={1} alignItems="center">
        <text fg={BORDER_FG}>
          {"↑↓ scroll  ·  PgUp/PgDn page  ·  Home/End edges  ·  A add row  ·  Ctrl+C quit"}
        </text>
      </box>
    </box>
  );
}

export default ScrollBoxExample;
