import type { Input } from "@bettertui/core";
import { useKeyboard, useRuntime } from "@bettertui/react";
import { useRef, useState } from "react";
import { useCommonDemoKeys } from "../lib/useCommonDemoKeys";
import { CoreInput } from "../widgets";

const SEPARATOR_FG = "#414868";
const HEADER_FG = "#7aa2f7";
const LABEL_FG = "#a9b1d6";
const FOCUSED_VALUE_FG = "#9ece6a";
const BLURRED_BORDER = "#414868";
const FOCUSED_BORDER = "#7aa2f7";

const FIELD_DEFS = [
  { label: "Name", placeholder: "Enter your full name…", password: false },
  { label: "Email", placeholder: "user@example.com", password: false },
  { label: "Password", placeholder: "At least 8 characters…", password: true },
] as const;

/**
 * React port of the vanilla `input.example.ts` — single-line inputs with
 * cursor, placeholder, password masking and events. Tab / Shift+Tab moves
 * focus between fields; the wrapper border colour tracks React focus state.
 */
export function InputExample() {
  useRuntime();
  const [values, setValues] = useState<string[]>(["", "", ""]);
  const [activeIndex, setActiveIndex] = useState(0);

  const inputRefs = useRef<Array<{ current: Input | null }>>([]);
  if (inputRefs.current.length !== FIELD_DEFS.length) {
    inputRefs.current = FIELD_DEFS.map(() => ({ current: null }));
  }
  useCommonDemoKeys();

  const focusInput = (index: number) => {
    const clamped = Math.max(0, Math.min(index, FIELD_DEFS.length - 1));
    for (const ref of inputRefs.current) {
      ref.current?.blur();
    }
    inputRefs.current[clamped]?.current?.focus();
    setActiveIndex(clamped);
  };

  useKeyboard((key) => {
    if (key.name === "tab") {
      if (key.shift) {
        focusInput(activeIndex - 1);
      } else {
        focusInput(activeIndex + 1);
      }
    }
  });

  return (
    <box flexDirection="column" width="100%" height="100%" padding={2} gap={1}>
      <text height={1} flexShrink={0} bold fg={HEADER_FG}>
        Input Component Example
      </text>
      <text height={1} flexShrink={0} fg={SEPARATOR_FG}>
        {"─".repeat(60)}
      </text>

      {FIELD_DEFS.map((field, index) => (
        <box key={field.label} flexDirection="row" gap={1} alignItems="center" flexShrink={0}>
          <text width={10} flexShrink={0} fg={LABEL_FG}>
            {`${field.label}:`}
          </text>
          <box
            flexDirection="row"
            flexGrow={1}
            maxWidth={40}
            border
            borderStyle="single"
            borderColor={index === activeIndex ? FOCUSED_BORDER : BLURRED_BORDER}
          >
            <CoreInput
              options={{
                width: "100%",
                height: 1,
                placeholder: field.placeholder,
                password: field.password,
                placeholderColor: SEPARATOR_FG,
                textColor: "#c0caf5",
                focusedTextColor: "#ffffff",
                cursorColor: HEADER_FG,
                backgroundColor: "transparent",
                focusedBackgroundColor: "transparent",
              }}
              widgetRef={inputRefs.current[index]}
              onInput={(value) =>
                setValues((prev) => prev.map((v, i) => (i === index ? value : v)))
              }
              onFocused={() => setActiveIndex(index)}
              onEnter={() => focusInput(activeIndex + 1)}
            />
          </box>
        </box>
      ))}

      <text height={1} flexShrink={0} fg={SEPARATOR_FG}>
        {"─".repeat(60)}
      </text>

      <box flexDirection="column" width={70} flexShrink={0}>
        {FIELD_DEFS.map((field, index) => {
          const focused = index === activeIndex;
          const raw = values[index] ?? "";
          const display = field.password ? raw.replace(/./g, "*") : raw;
          return (
            <text
              key={field.label}
              height={1}
              flexShrink={0}
              bold
              fg={focused ? FOCUSED_VALUE_FG : LABEL_FG}
            >
              {`${field.label}: ${display || "(empty)"} [${focused ? "FOCUSED" : "blurred"}]`}
            </text>
          );
        })}
        <text height={1} flexShrink={0} marginTop={1} fg={SEPARATOR_FG}>
          Tab / Shift+Tab to navigate · Ctrl+C to quit
        </text>
      </box>
    </box>
  );
}

export default InputExample;
