import { useRuntime } from "@bettertui/react";
import { useEffect, useState } from "react";
import { useCommonDemoKeys } from "../lib/useCommonDemoKeys";

const SECTION_LABEL = "#565f89";
const SEPARATOR_FG = "#414868";
const HEADER_FG = "#7aa2f7";
const BODY_FG = "#c0caf5";
const MUTED_FG = "#a9b1d6";

const STYLE_EXAMPLES = [
  ["bold", { bold: true }],
  ["italic", { italic: true }],
  ["underline", { underline: true }],
  ["dim", { dim: true }],
  ["strikethrough", { strikethrough: true }],
] as const;

const COLORS = [
  ["red", "#f7768e"],
  ["green", "#9ece6a"],
  ["blue", "#7aa2f7"],
  ["yellow", "#e0af68"],
  ["purple", "#bb9af7"],
  ["cyan", "#7dcfff"],
] as const;

/**
 * React port of the vanilla `text.example.ts` — styled text: color helpers,
 * wrapping, truncation, live frame counter.
 */
export function TextExample() {
  const renderer = useRuntime();
  const [frameCount, setFrameCount] = useState(0);
  useCommonDemoKeys();

  useEffect(() => {
    renderer.setBackgroundColor("#1a1b26");
    const onFrame = () => {
      setFrameCount((count) => count + 1);
    };
    renderer.on("frame", onFrame);
    return () => {
      renderer.off("frame", onFrame);
    };
  }, [renderer]);

  return (
    <box flexDirection="column" width="100%" height="100%" padding={1} gap={1}>
      <text height={1} flexShrink={0} bold fg={HEADER_FG}>
        Text Component Examples
      </text>
      <text height={1} flexShrink={0} fg={SEPARATOR_FG}>
        {"─".repeat(70)}
      </text>

      <text height={1} flexShrink={0} fg={SECTION_LABEL}>
        1. Plain text
      </text>
      <text flexShrink={0} fg={BODY_FG}>
        Plain text — no styling applied.
      </text>

      <text height={1} flexShrink={0} fg={SECTION_LABEL}>
        2. Style helpers
      </text>
      <box flexDirection="row" gap={2} flexShrink={0} flexWrap="wrap">
        {STYLE_EXAMPLES.map(([label, style]) => (
          <text key={label} fg={BODY_FG} {...style}>
            {label}
          </text>
        ))}
      </box>

      <text height={1} flexShrink={0} fg={SECTION_LABEL}>
        3. Colors
      </text>
      <box flexDirection="row" gap={2} flexShrink={0} flexWrap="wrap">
        {COLORS.map(([name, hex]) => (
          <text key={name} fg={hex} bold>
            {name}
          </text>
        ))}
      </box>

      <text height={1} flexShrink={0} fg={SECTION_LABEL}>
        4. Word-wrap (width: 50)
      </text>
      <text width={50} wrap fg={MUTED_FG} flexShrink={0}>
        This is a long paragraph that wraps at word boundaries when it exceeds the container width.
      </text>

      <text height={1} flexShrink={0} fg={SECTION_LABEL}>
        5. Truncation (width: 30)
      </text>
      <text width={30} truncate fg={MUTED_FG} flexShrink={0}>
        This text is very long and will be truncated with an ellipsis
      </text>

      <text height={1} flexShrink={0} fg={SECTION_LABEL}>
        6. Live update (frame counter)
      </text>
      <box flexDirection="row" gap={1} width={40} flexShrink={0}>
        <text fg={MUTED_FG}>Frames rendered: </text>
        <text fg="#e0af68" bold>
          {String(frameCount)}
        </text>
      </box>
    </box>
  );
}

export default TextExample;
