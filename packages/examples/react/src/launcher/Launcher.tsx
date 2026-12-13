import { useKeyboard, useRuntime } from "@bettertui/react";
import { useEffect, useState } from "react";
import { DEFAULT_THEME_MODE, type ThemeMode } from "../constants";
import { useCommonDemoKeys } from "../lib/useCommonDemoKeys";
import type { ExampleDefinition } from "../types/exampleList.types";
import { MenuScreen } from "./MenuScreen";

/**
 * Top-level launcher — routes between the menu screen and the selected
 * example component, tracks the active theme mode and owns the global
 * keyboard shortcuts (ctrl+c quits, Escape returns to the menu).
 */
export function Launcher() {
  const renderer = useRuntime();
  const [themeMode, setThemeMode] = useState<ThemeMode>(
    (renderer.themeMode as ThemeMode | null) ?? DEFAULT_THEME_MODE,
  );
  const [activeExample, setActiveExample] = useState<ExampleDefinition | null>(null);
  useCommonDemoKeys();

  useEffect(() => {
    const onThemeMode = (mode: ThemeMode) => {
      setThemeMode(mode);
    };
    renderer.on("theme_mode", onThemeMode);
    return () => {
      renderer.off("theme_mode", onThemeMode);
    };
  }, [renderer]);

  useKeyboard((key) => {
    if (key.name === "c" && key.ctrl) {
      renderer.destroy();
      process.exit(0);
    }
    if (activeExample && key.name === "escape") {
      setActiveExample(null);
    }
  });

  if (activeExample) {
    const Example = activeExample.Component;
    if (!Example) {
      return (
        <box flexDirection="column" width="100%" height="100%" padding={2}>
          <text fg="#f7768e">
            {`${activeExample.unavailableMessage ?? `${activeExample.name} is not implemented yet.`} Press Escape to return.`}
          </text>
        </box>
      );
    }
    return <Example />;
  }

  return (
    <MenuScreen themeMode={themeMode} onSelectExample={(example) => setActiveExample(example)} />
  );
}

export default Launcher;
