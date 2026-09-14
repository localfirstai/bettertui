import { useKeyboard, useRuntime } from "@bettertui/react";
import { useEffect, useRef, useState } from "react";
import { APP_THEME } from "../constants/theme";
import { useCommonDemoKeys } from "../lib/useCommonDemoKeys";

/** Steady-state frame text for each of the four animation phases. */
const PHASE_LABELS = [
  "Original Hierarchy",
  "C Group on Top",
  "B Group on Top",
  "Equal Parents — child z-index decides",
] as const;

/** Group z-index values (A, B, C) for each animation phase. */
const PHASE_Z_INDICES: Array<readonly [number, number, number]> = [
  [100, 50, 20],
  [50, 20, 100],
  [20, 100, 50],
  [60, 60, 60],
];

const INITIAL_SPEED_MS = 2000;

/**
 * React port of the vanilla `nestedZindex.example.ts` — three overlapping
 * groups whose z-index layering cycles through four phases on a frame
 * callback; `+` / `-` adjust the phase duration.
 */
export function NestedZIndexExample() {
  const renderer = useRuntime();
  const tokens = APP_THEME.dark.saha.tokens;
  const [phase, setPhase] = useState(0);
  const speedRef = useRef(INITIAL_SPEED_MS);
  useCommonDemoKeys();

  useEffect(() => {
    renderer.setBackgroundColor(tokens.background);
  }, [renderer, tokens.background]);

  // Cycle the layering phase from the wall clock, exactly like the vanilla
  // frame callback. React bails out when the phase is unchanged.
  useEffect(() => {
    const onFrame = () => {
      const newPhase = Math.floor((Date.now() % (speedRef.current * 4)) / speedRef.current);
      setPhase(newPhase);
    };
    renderer.setFrameCallback(onFrame);
    return () => {
      renderer.removeFrameCallback(onFrame);
    };
  }, [renderer]);

  useKeyboard((key) => {
    if (key.name === "+" || key.name === "=") {
      speedRef.current = Math.max(500, speedRef.current - 200);
    } else if (key.name === "-" || key.name === "_") {
      speedRef.current = Math.min(5000, speedRef.current + 200);
    }
  });

  const [zIndexA, zIndexB, zIndexC] = PHASE_Z_INDICES[phase];
  const phaseText = `Animation Phase: ${phase + 1}/4 — ${PHASE_LABELS[phase]}`;
  const zIndicesText = `Current Z-Indices — A:${zIndexA}  B:${zIndexB}  C:${zIndexC}`;

  return (
    <box flexDirection="column" width="100%" height="100%" backgroundColor={tokens.background}>
      <box
        flexGrow={1}
        flexShrink={1}
        flexDirection="column"
        alignItems="stretch"
        position="relative"
        backgroundColor={tokens.background}
      >
        <text
          layout={{ position: "absolute", left: 2, top: 1 }}
          zIndex={1000}
          bold
          underline
          fg={tokens.primary}
        >
          {"Nested Render Objects & Z-Index Demo"}
        </text>

        {/* Group A */}
        <box
          key={`group-a-${zIndexA}`}
          layout={{ position: "absolute", left: 4, top: 4 }}
          zIndex={zIndexA}
          width={50}
          height={16}
          border
          borderStyle="single"
          borderColor={tokens.primary}
          backgroundColor={tokens.secondary}
          title={`Group A  (z=${zIndexA})`}
          titleAlignment="center"
        >
          <box
            layout={{ position: "absolute", left: 2, top: 2 }}
            zIndex={10}
            width={22}
            height={5}
            backgroundColor={tokens.accent}
            border
            borderStyle="single"
            borderColor={tokens.ring}
            title="z=10"
            titleAlignment="center"
            flexDirection="row"
            alignItems="center"
            justifyContent="center"
          >
            <text bold fg={tokens.primary}>
              A1
            </text>
          </box>
          <box
            layout={{ position: "absolute", left: 2, top: 9 }}
            zIndex={5}
            width={14}
            height={3}
            backgroundColor={tokens.secondary}
            border
            borderStyle="single"
            borderColor={tokens.border}
            title="z=5"
            titleAlignment="center"
            flexDirection="row"
            alignItems="center"
            justifyContent="center"
          >
            <text bold fg={tokens.mutedForeground}>
              A2
            </text>
          </box>
        </box>

        {/* Group B */}
        <box
          key={`group-b-${zIndexB}`}
          layout={{ position: "absolute", left: 16, top: 7 }}
          zIndex={zIndexB}
          width={50}
          height={16}
          border
          borderStyle="single"
          borderColor={tokens.info}
          backgroundColor={tokens.muted}
          title={`Group B  (z=${zIndexB})`}
          titleAlignment="center"
        >
          <box
            layout={{ position: "absolute", left: 2, top: 2 }}
            zIndex={20}
            width={22}
            height={5}
            backgroundColor={tokens.secondary}
            border
            borderStyle="double"
            borderColor={tokens.info}
            title="z=20"
            titleAlignment="center"
            flexDirection="row"
            alignItems="center"
            justifyContent="center"
          >
            <text bold fg={tokens.info}>
              B1
            </text>
          </box>
          <box
            layout={{ position: "absolute", left: 2, top: 9 }}
            zIndex={15}
            width={14}
            height={3}
            backgroundColor={tokens.muted}
            border
            borderStyle="single"
            borderColor={tokens.border}
            title="z=15"
            titleAlignment="center"
            flexDirection="row"
            alignItems="center"
            justifyContent="center"
          >
            <text bold fg={tokens.mutedForeground}>
              B2
            </text>
          </box>
        </box>

        {/* Group C */}
        <box
          key={`group-c-${zIndexC}`}
          layout={{ position: "absolute", left: 28, top: 10 }}
          zIndex={zIndexC}
          width={50}
          height={16}
          border
          borderStyle="single"
          borderColor={tokens.warning}
          backgroundColor={tokens.accent}
          title={`Group C  (z=${zIndexC})`}
          titleAlignment="center"
        >
          <box
            layout={{ position: "absolute", left: 2, top: 2 }}
            zIndex={30}
            width={22}
            height={5}
            backgroundColor={tokens.secondary}
            border
            borderStyle="round"
            borderColor={tokens.warning}
            title="z=30"
            titleAlignment="center"
            flexDirection="row"
            alignItems="center"
            justifyContent="center"
          >
            <text bold fg={tokens.warning}>
              C1
            </text>
          </box>
          <box
            layout={{ position: "absolute", left: 2, top: 9 }}
            zIndex={25}
            width={14}
            height={3}
            backgroundColor={tokens.muted}
            border
            borderStyle="single"
            borderColor={tokens.border}
            title="z=25"
            titleAlignment="center"
            flexDirection="row"
            alignItems="center"
            justifyContent="center"
          >
            <text bold fg={tokens.mutedForeground}>
              C2
            </text>
          </box>
        </box>

        <text
          layout={{ position: "absolute", left: 2, bottom: 4 }}
          zIndex={1000}
          fg={tokens.mutedForeground}
        >
          {"A → A1 (z=10)  A2 (z=5)   ·   B → B1 (z=20)  B2 (z=15)   ·   C → C1 (z=30)  C2 (z=25)"}
        </text>
        <text
          layout={{ position: "absolute", left: 2, bottom: 3 }}
          zIndex={1000}
          fg={tokens.mutedForeground}
        >
          {
            "Group z-index beats child z-index — C1 (z=30) is occluded by Group A (z=100) when Group C has z=20"
          }
        </text>
        <text
          key={phaseText}
          layout={{ position: "absolute", left: 2, bottom: 1 }}
          zIndex={1000}
          fg={tokens.foreground}
        >
          {phaseText}
        </text>
        <text
          key={zIndicesText}
          layout={{ position: "absolute", left: 44, bottom: 1 }}
          zIndex={1000}
          fg={tokens.secondaryForeground}
        >
          {zIndicesText}
        </text>
      </box>
    </box>
  );
}

export default NestedZIndexExample;
