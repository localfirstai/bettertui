import { InputEvents, RenderableEvents, type Textarea } from "@bettertui/core";
import { useRuntime } from "@bettertui/react";
import { useEffect, useRef, useState } from "react";
import { useCommonDemoKeys } from "../lib/useCommonDemoKeys";
import { CoreTextarea, useWidgetEvents } from "../widgets";

const APP_BG = "#1a1b26";
const SEPARATOR_FG = "#414868";
const HEADER_FG = "#7aa2f7";
const BODY_FG = "#c0caf5";
const DIM_FG = "#565f89";

const INITIAL_CONTENT = [
  "// Welcome to the Textarea component example.",
  "// This is a multi-line editable field.",
  "//",
  "// Features:",
  "//   • Full cursor movement (arrows, Home, End, PgUp, PgDn)",
  "//   • Word-wrap mode",
  "//   • Text selection",
  "//   • Read/write mode toggle (press Ctrl+R)",
  "//",
  "// Start typing below:",
  "",
].join("\n");

interface EditorStats {
  chars: number;
  words: number;
  lines: number;
}

function countWords(text: string): number {
  return text.trim() === "" ? 0 : text.trim().split(/\s+/).length;
}

function computeStats(text: string): EditorStats {
  return {
    chars: text.length,
    words: countWords(text),
    lines: text === "" ? 0 : text.split("\n").length,
  };
}

/**
 * React port of the vanilla `textarea.example.ts` — a multi-line word-wrapping
 * editor with a live stats bar (chars / words / lines). The wrapper border
 * tracks focus state.
 */
export function TextareaExample() {
  const renderer = useRuntime();
  const editorRef = useRef<Textarea | null>(null);
  const [stats, setStats] = useState<EditorStats>(() => computeStats(INITIAL_CONTENT));
  const [focused, setFocused] = useState(false);
  useCommonDemoKeys();

  useEffect(() => {
    renderer.setBackgroundColor(APP_BG);
  }, [renderer]);

  useEffect(() => {
    editorRef.current?.focus();
  }, []);

  const refreshStats = (): void => {
    setStats(computeStats(editorRef.current?.plainText ?? ""));
  };

  useWidgetEvents(editorRef, {
    [InputEvents.INPUT]: () => refreshStats(),
    [RenderableEvents.FOCUSED]: () => {
      setFocused(true);
      refreshStats();
    },
    [RenderableEvents.BLURRED]: () => setFocused(false),
  });

  return (
    <box flexDirection="column" width="100%" height="100%" padding={1} gap={1}>
      <text height={1} flexShrink={0} bold fg={HEADER_FG}>
        Textarea Component Example
      </text>
      <text height={1} flexShrink={0} fg={SEPARATOR_FG}>
        {"─".repeat(70)}
      </text>

      <text height={1} flexShrink={0} fg={DIM_FG}>
        {"Multi-line text editor  ·  wrapMode: word"}
      </text>

      <CoreTextarea
        host={{
          flexGrow: 1,
          flexShrink: 1,
          flexBasis: 0,
          minHeight: 0,
          border: true,
          borderStyle: "round",
          borderColor: focused ? HEADER_FG : SEPARATOR_FG,
          title: " editor.ts ",
          titleAlignment: "left",
        }}
        options={{
          id: "main-editor",
          width: "100%",
          height: "100%",
          initialValue: INITIAL_CONTENT,
          textColor: BODY_FG,
          focusedTextColor: "#ffffff",
          cursorColor: HEADER_FG,
          backgroundColor: "transparent",
          focusedBackgroundColor: "transparent",
          wrapMode: "word",
          showCursor: true,
          selectionBg: "#364A82",
          selectionFg: BODY_FG,
        }}
        widgetRef={editorRef}
      />

      <box flexDirection="row" height={1} flexShrink={0} alignItems="center">
        <text bold fg={HEADER_FG}>
          Stats:
        </text>
        <text fg={BODY_FG}>
          {` ${stats.chars} chars  ·  ${stats.words} words  ·  ${stats.lines} lines`}
        </text>
      </box>

      <text height={1} flexShrink={0} fg={SEPARATOR_FG}>
        Ctrl+C quit
      </text>
    </box>
  );
}

export default TextareaExample;
