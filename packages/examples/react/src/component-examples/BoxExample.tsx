import { useRuntime } from "@bettertui/react";
import { useEffect } from "react";

const SECTION_LABEL = "#565f89";
const SEPARATOR_FG = "#414868";
const HEADER_FG = "#7aa2f7";
const BODY_FG = "#c0caf5";
const MUTED_FG = "#a9b1d6";

const BORDER_STYLES = ["single", "double", "round", "thick", "dashed", "ascii"] as const;

/**
 * React port of the vanilla `box.example.ts` — flexbox containers: row/column,
 * centered, bordered, titled.
 */
export function BoxExample() {
  const renderer = useRuntime();

  useEffect(() => {
    renderer.setBackgroundColor("#1a1b26");
  }, [renderer]);

  return (
    <box flexDirection="column" width="100%" height="100%" padding={1} gap={1}>
      <text height={1} flexShrink={0} bold fg={HEADER_FG}>
        Box Component Examples
      </text>
      <box height={1} flexShrink={0} flexDirection="row">
        <text fg={SEPARATOR_FG}>{"─".repeat(60)}</text>
      </box>

      <box flexDirection="column" flexShrink={0}>
        <text height={1} fg={SECTION_LABEL}>
          1. Row layout with gap
        </text>
        <box flexDirection="row" gap={2} height={5} flexShrink={0}>
          {(
            [
              ["flexGrow: 1", "#9ece6a", 1],
              ["flexGrow: 2", "#e0af68", 2],
              ["flexGrow: 1", "#bb9af7", 1],
            ] as const
          ).map(([label, color, grow]) => (
            <box
              key={label + grow}
              flexGrow={grow}
              border
              borderStyle="single"
              borderColor={color}
              justifyContent="center"
              alignItems="center"
              flexDirection="column"
            >
              <text fg={color}>{label}</text>
            </box>
          ))}
        </box>
      </box>

      <box flexDirection="column" flexShrink={0}>
        <text height={1} fg={SECTION_LABEL}>
          2. Centered content
        </text>
        <box
          height={5}
          justifyContent="center"
          alignItems="center"
          border
          borderStyle="round"
          borderColor={HEADER_FG}
          backgroundColor="#24283b"
          flexShrink={0}
          flexDirection="column"
        >
          <text bold fg={BODY_FG}>
            Centered!
          </text>
        </box>
      </box>

      <box flexDirection="column" flexShrink={0}>
        <text height={1} fg={SECTION_LABEL}>
          3. Border styles
        </text>
        <box flexDirection="row" gap={2} height={4} flexShrink={0}>
          {BORDER_STYLES.map((style) => (
            <box
              key={style}
              flexGrow={1}
              border
              borderStyle={style}
              borderColor="#565f89"
              justifyContent="center"
              alignItems="center"
              flexDirection="column"
            >
              <text fg={MUTED_FG}>{style}</text>
            </box>
          ))}
        </box>
      </box>

      <box flexDirection="column" flexShrink={0}>
        <text height={1} fg={SECTION_LABEL}>
          4. Titled border
        </text>
        <box
          height={5}
          border
          borderStyle="round"
          borderColor="#e0af68"
          title=" Panel Title "
          titleAlignment="center"
          padding={1}
          flexDirection="column"
          gap={1}
          flexShrink={0}
        >
          <text fg={BODY_FG}>Content inside a titled panel.</text>
          <text fg={MUTED_FG}>Bottom title shows below.</text>
        </box>
      </box>
    </box>
  );
}

export default BoxExample;
