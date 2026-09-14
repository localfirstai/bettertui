import {
  Box,
  bold,
  type CanvasOptions,
  fg,
  type Screen,
  ScreenEvents,
  Select,
  SelectEvents,
  type SelectOption,
  Text,
  t,
} from "@bettertui/core";
import { useRuntime } from "@bettertui/react";
import { useEffect, useRef } from "react";
import { useCommonDemoKeys } from "../lib/useCommonDemoKeys";
import { CoreCanvas } from "../widgets";

const APP_BG = "#1a1b26";
const HEADER_BG = "#24283b";
const FOOTER_BG = "#292e42";
const BORDER_MUTED = "#414868";
const ACCENT_FG = "#7aa2f7";
const MUTED_FG = "#a9b1d6";
const DIM_FG = "#565f89";
const BODY_FG = "#c0caf5";
const SELECTED_BG = "#2a2e43";

const NAV_OPTIONS: SelectOption[] = [
  { name: "Dashboard", description: "Overview & metrics", value: "dashboard" },
  { name: "Projects", description: "Manage your projects", value: "projects" },
  { name: "Tasks", description: "Your open tasks", value: "tasks" },
  {
    name: "Calendar",
    description: "Schedule & upcoming events",
    value: "calendar",
  },
  { name: "Messages", description: "Team communications", value: "messages" },
  { name: "Reports", description: "Analytics and exports", value: "reports" },
  {
    name: "Settings",
    description: "Workspace configuration",
    value: "settings",
  },
];

const PAGE_CONTENT: Record<string, string> = {
  dashboard: "Welcome back!\n\nYou have 3 open tasks, 2 upcoming meetings,\nand 1 new message.",
  projects:
    "Active projects:\n• BetterTUI (in progress)\n• Docs Site (review)\n• CLI Tools (planning)",
  tasks: "Open tasks:\n☐ Fix layout engine test\n☐ Write component docs\n☐ Publish 0.1.0 release",
  calendar: "Today:\n10:00 Team standup\n14:30 Design review\n\nTomorrow:\n09:00 Sprint planning",
  messages: "Unread (2):\n• Alice: Great work on the layout engine!\n• Bob: Ready for code review?",
  reports: "Last 7 days:\nBuild time:     avg 1.2s\nTest coverage:  87%\nBundle size:    142 KB",
  settings: "Theme: Dark Blue\nFont: Monospace 13px\nTabSize: 2\nAutoSave: true",
};

const CANVAS_OPTIONS: CanvasOptions = {
  id: "canvas-example",
  backgroundColor: APP_BG,
  header: {
    height: 3,
    backgroundColor: HEADER_BG,
    border: ["bottom"],
    borderStyle: "single",
    borderColor: BORDER_MUTED,
    title: " BetterTUI App Shell (Canvas/Screen Example) ",
    titleAlignment: "center",
    alignItems: "center",
    paddingX: 2,
  },
  body: {
    flexDirection: "row",
  },
  footer: {
    height: 1,
    backgroundColor: FOOTER_BG,
    alignItems: "center",
    paddingX: 2,
  },
};

/**
 * React port of the vanilla `canvas.example.ts` — a full-viewport app shell
 * with a header, a sidebar navigation, a main content pane and a status
 * footer. Arrow keys move the sidebar selection and switch pages.
 */
export function CanvasExample() {
  const renderer = useRuntime();
  const screenRef = useRef<Screen | null>(null);
  useCommonDemoKeys();

  useEffect(() => {
    renderer.setBackgroundColor(APP_BG);
  }, [renderer]);

  useEffect(() => {
    const screen = screenRef.current;
    if (!screen) {
      return;
    }

    const versionLabel = new Text(renderer, {
      content: t`${fg(DIM_FG)("v0.1.0")}`,
    });
    screen.header?.add(versionLabel);

    const sidebarBox = new Box(renderer, {
      id: "sidebar",
      width: 22,
      flexShrink: 0,
      border: ["right"],
      borderStyle: "single",
      borderColor: BORDER_MUTED,
      flexDirection: "column",
      paddingY: 1,
      overflow: "hidden",
    });

    const sideNav = new Select(renderer, {
      id: "sidenav",
      options: NAV_OPTIONS,
      width: "100%",
      flexGrow: 1,
      showDescription: false,
      showScrollIndicator: false,
      wrapSelection: false,
      textColor: MUTED_FG,
      selectedBackgroundColor: SELECTED_BG,
      selectedTextColor: ACCENT_FG,
      backgroundColor: "transparent",
      focusedBackgroundColor: "transparent",
    });

    sidebarBox.add(sideNav);
    screen.body.add(sidebarBox);

    const mainArea = new Box(renderer, {
      flexGrow: 1,
      flexDirection: "column",
      padding: 2,
      gap: 1,
    });

    const contentTitle = new Text(renderer, {
      height: 1,
      flexShrink: 0,
      fg: ACCENT_FG,
    });
    const contentBody = new Text(renderer, {
      flexGrow: 1,
      wrapMode: "word",
      fg: BODY_FG,
    });

    mainArea.add(contentTitle);
    mainArea.add(contentBody);
    screen.body.add(mainArea);

    const footerStatus = new Text(renderer, {
      content: t`${fg(DIM_FG)("↑↓ navigate  ·  Enter select  ·  Ctrl+C quit")}`,
      fg: DIM_FG,
    });
    screen.footer?.add(footerStatus);

    const showPage = (value: unknown): void => {
      const key = String(value);
      const page = NAV_OPTIONS.find((o) => o.value === value);
      contentTitle.content = t`${bold(fg(ACCENT_FG)(page?.name ?? key))}`;
      contentBody.content = PAGE_CONTENT[key] ?? "";
    };

    const onSelectionChanged = (_index: number, option: SelectOption): void => {
      showPage(option.value);
    };
    const onItemSelected = (_index: number, option: SelectOption): void => {
      showPage(option.value);
    };
    sideNav.on(SelectEvents.SELECTION_CHANGED, onSelectionChanged);
    sideNav.on(SelectEvents.ITEM_SELECTED, onItemSelected);

    const onResize = (e: { width: number; height: number }): void => {
      footerStatus.content = t`${fg(DIM_FG)(
        `↑↓ navigate  ·  Ctrl+C quit  ·  terminal: ${e.width}×${e.height}`,
      )}`;
    };
    screen.on(ScreenEvents.RESIZE, onResize);

    showPage("dashboard");
    sideNav.focus();

    return () => {
      sideNav.off(SelectEvents.SELECTION_CHANGED, onSelectionChanged);
      sideNav.off(SelectEvents.ITEM_SELECTED, onItemSelected);
      screen.off(ScreenEvents.RESIZE, onResize);
    };
  }, [renderer]);

  return <CoreCanvas options={CANVAS_OPTIONS} widgetRef={screenRef} />;
}

export default CanvasExample;
