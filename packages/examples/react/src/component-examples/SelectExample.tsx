import type { Select, SelectOption } from "@bettertui/core";
import { useRuntime } from "@bettertui/react";
import { useEffect, useRef, useState } from "react";
import { useCommonDemoKeys } from "../lib/useCommonDemoKeys";
import { CoreSelect } from "../widgets";

const HEADER_FG = "#7aa2f7";
const BODY_FG = "#c0caf5";
const MUTED_FG = "#a9b1d6";
const DIM_FG = "#414868";
const PANEL_BORDER = "#414868";
const SELECTED_BG = "#2a2e43";

const MENU_OPTIONS: SelectOption[] = [
  {
    name: "New Project",
    description: "Create a new project from a template",
    value: "new",
  },
  {
    name: "Open Project",
    description: "Open an existing project from disk",
    value: "open",
  },
  {
    name: "Clone Repo",
    description: "Clone a remote Git repository",
    value: "clone",
  },
  {
    name: "Recent Files",
    description: "Quickly jump to recently opened files",
    value: "recent",
  },
  {
    name: "Settings",
    description: "Edit editor and workspace preferences",
    value: "settings",
  },
  {
    name: "Extensions",
    description: "Browse and install extensions",
    value: "ext",
  },
  {
    name: "Keyboard Shortcuts",
    description: "View and customise keyboard bindings",
    value: "keys",
  },
  {
    name: "Command Palette",
    description: "Run any command by name",
    value: "cmd",
  },
  {
    name: "About",
    description: "Version info and release notes",
    value: "about",
  },
  { name: "Quit", description: "Exit the application", value: "quit" },
];

/**
 * React port of the vanilla `select.example.ts` — a two-pane picker: the
 * option list on the left and details for the highlighted option on the
 * right. Arrow keys move the selection, Enter confirms, Quit exits.
 */
export function SelectExample() {
  const renderer = useRuntime();
  const [selected, setSelected] = useState<SelectOption | null>(MENU_OPTIONS[0] ?? null);
  const selectRef = useRef<Select | null>(null);

  useCommonDemoKeys();

  useEffect(() => {
    renderer.setBackgroundColor("#1a1b26");
  }, [renderer]);

  useEffect(() => {
    selectRef.current?.focus();
  }, []);

  return (
    <box flexDirection="column" width="100%" height="100%" padding={1} gap={1}>
      <text height={1} flexShrink={0} bold fg={HEADER_FG}>
        Select Component Example
      </text>

      {/* Main layout: list + detail pane side-by-side */}
      <box flexDirection="row" gap={2} flexGrow={1} flexShrink={1} flexBasis={0} minHeight={0}>
        {/* List panel */}
        <box
          width={35}
          flexShrink={0}
          flexGrow={0}
          overflow="hidden"
          border
          borderStyle="round"
          borderColor={PANEL_BORDER}
          title=" Menu "
          titleAlignment="center"
        >
          <CoreSelect
            host={{ width: "100%", height: "100%" }}
            options={{
              options: MENU_OPTIONS,
              selectedIndex: 0,
              width: "100%",
              height: "100%",
              showDescription: false,
              showScrollIndicator: true,
              wrapSelection: false,
              fastScrollStep: 3,
              textColor: MUTED_FG,
              selectedBackgroundColor: SELECTED_BG,
              selectedTextColor: BODY_FG,
              focusedTextColor: BODY_FG,
              backgroundColor: "transparent",
              focusedBackgroundColor: "transparent",
            }}
            widgetRef={selectRef}
            onSelectionChange={(_index, option) => setSelected(option)}
            onSelect={(_index, option) => {
              if (option.value === "quit") process.exit(0);
              setSelected(option);
            }}
          />
        </box>

        {/* Detail pane */}
        <box
          flexGrow={1}
          border
          borderStyle="round"
          borderColor={PANEL_BORDER}
          title=" Details "
          titleAlignment="center"
          padding={1}
          flexDirection="column"
          gap={1}
        >
          <box flexDirection="column" flexGrow={1}>
            {selected ? (
              <>
                <text bold fg={HEADER_FG}>
                  {selected.name}
                </text>
                <text wrap fg={MUTED_FG}>
                  {selected.description}
                </text>
                <text fg={DIM_FG}>{`value: ${String(selected.value)}`}</text>
              </>
            ) : null}
          </box>
          <text height={1} flexShrink={0} fg={DIM_FG}>
            {"↑↓ navigate  ·  Enter confirm  ·  Esc return"}
          </text>
        </box>
      </box>
    </box>
  );
}

export default SelectExample;
