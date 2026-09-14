#!/usr/bin/env tsx

import { createCliRenderer, type LogLevel } from "@bettertui/core";
import { createRoot } from "@bettertui/react";
import { DEFAULT_THEME_MODE, MENU_TERMINAL_TITLE, MENU_THEMES } from "./constants";
import { Launcher } from "./launcher/Launcher";

const logLevel = (process.env.BTUI_LOG_LEVEL as LogLevel) ?? "info";
const logFile = process.env.BTUI_LOG_FILE ?? "logs/examples-react.log";

const renderer = await createCliRenderer({
  exitOnCtrlC: false,
  targetFps: 60,
  logger: {
    dev: true,
    level: logLevel,
    file: logFile,
  },
});

renderer.setTerminalTitle(MENU_TERMINAL_TITLE);
renderer.setBackgroundColor(MENU_THEMES[DEFAULT_THEME_MODE].components.appBackground);

const root = createRoot(renderer);
root.render(<Launcher />);
