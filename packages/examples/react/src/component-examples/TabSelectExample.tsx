import type { TabOption, TabSelect } from "@bettertui/core";
import { useRuntime } from "@bettertui/react";
import { useEffect, useRef, useState } from "react";
import { useCommonDemoKeys } from "../lib/useCommonDemoKeys";
import { CoreTabSelect } from "../widgets";

const HEADER_FG = "#7aa2f7";
const BODY_FG = "#c0caf5";
const BORDER_FG = "#414868";
const INACTIVE_FG = "#565f89";
const HEADER_BG = "#24283b";

const TAB_DEFS: TabOption[] = [
  {
    name: "Overview",
    description: "Project summary and quick-stats",
    value: "overview",
  },
  {
    name: "Files",
    description: "Browse the project file tree",
    value: "files",
  },
  {
    name: "Terminal",
    description: "Integrated terminal emulator",
    value: "terminal",
  },
  {
    name: "Extensions",
    description: "Installed and available extensions",
    value: "extensions",
  },
  {
    name: "Settings",
    description: "Workspace and editor preferences",
    value: "settings",
  },
];

const TAB_CONTENT: Record<string, string> = {
  overview:
    "Project: BetterTUI\nVersion: 0.1.0\nLicense: MIT\n\nA high-performance terminal UI framework.",
  files:
    "src/\n  index.ts\n  components/\n    Box.ts\n    Text.ts\n    Input.ts\npackage.json\ntsconfig.json",
  terminal:
    "$ pnpm build\n✓ core compiled in 1.2s\n✓ examples compiled in 0.8s\n\nBuild succeeded.",
  extensions:
    "Installed:\n  • Biome (lint + format)\n  • Vitest (test runner)\n  • TypeScript LSP\n\nAvailable: 42 extensions",
  settings:
    "Theme: Midnight\nFont: Monospace 13px\nTabSize: 2\nFormatOnSave: true\nLineNumbers: relative",
};

/**
 * React port of the vanilla `tabSelect.example.ts` — a tab bar with
 * descriptions and an underline indicator above a content pane that swaps
 * its text as the selection moves. Arrow keys navigate tabs, Enter confirms.
 */
export function TabSelectExample() {
  const renderer = useRuntime();
  const [activeTab, setActiveTab] = useState("overview");
  const tabBarRef = useRef<TabSelect | null>(null);

  useCommonDemoKeys();

  useEffect(() => {
    renderer.setBackgroundColor("#1a1b26");
  }, [renderer]);

  useEffect(() => {
    tabBarRef.current?.focus();
  }, []);

  const showTabContent = (option: unknown): void => {
    setActiveTab(String((option as TabOption).value));
  };

  return (
    <box flexDirection="column" width="100%" height="100%">
      {/* Header */}
      <box
        height={3}
        flexShrink={0}
        backgroundColor={HEADER_BG}
        border={["bottom"]}
        borderStyle="single"
        borderColor={BORDER_FG}
        alignItems="center"
        paddingLeft={2}
        paddingRight={2}
      >
        <text bold fg={HEADER_FG}>
          TabSelect Example
        </text>
      </box>

      {/* Tab bar */}
      <CoreTabSelect
        host={{ width: "100%", height: 3, flexShrink: 0 }}
        options={{
          options: TAB_DEFS,
          selectedIndex: 0,
          width: "100%",
          height: 3,
          flexShrink: 0,
          showUnderline: true,
          showDescription: true,
          showScrollArrows: true,
          wrapSelection: false,
          tabPadding: 2,
          tabGap: 0,
          backgroundColor: HEADER_BG,
          textColor: INACTIVE_FG,
          selectedTextColor: HEADER_FG,
          activeUnderlineColor: HEADER_FG,
          inactiveUnderlineColor: BORDER_FG,
          descriptionColor: BORDER_FG,
        }}
        widgetRef={tabBarRef}
        onSelectionChange={(_index, option) => showTabContent(option)}
        onSelect={(_index, option) => showTabContent(option)}
      />

      {/* Content area */}
      <box
        flexGrow={1}
        border
        borderStyle="single"
        borderColor={BORDER_FG}
        marginLeft={2}
        marginRight={2}
        marginTop={1}
        marginBottom={1}
        padding={1}
        flexDirection="column"
      >
        {/* Keyed by tab: the engine measures a text node's line count at
            creation, so a content swap that grows beyond the initial line
            count would clip without recreating the node. */}
        <text key={activeTab} flexGrow={1} wrap fg={BODY_FG}>
          {TAB_CONTENT[activeTab] ?? ""}
        </text>
      </box>

      {/* Footer hint */}
      <text height={1} flexShrink={0} textAlign="center" marginBottom={1} fg={BORDER_FG}>
        {"← → navigate tabs  ·  Enter confirm  ·  Ctrl+C quit"}
      </text>
    </box>
  );
}

export default TabSelectExample;
