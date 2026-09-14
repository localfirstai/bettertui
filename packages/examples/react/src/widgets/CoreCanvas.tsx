import type { CliRenderer } from "@bettertui/core";
import { type CanvasOptions, Screen } from "@bettertui/core";
import { useRuntime } from "@bettertui/react";
import { useEffect, useRef } from "react";

export interface CoreCanvasProps {
  /** Widget constructor options (header/body/footer slots, colors, ...). */
  options?: CanvasOptions;
  /** Imperative access to the mounted widget. */
  widgetRef?: { current: Screen | null };
}

/**
 * Bridges the core `Screen` (full-viewport app shell) widget into a React
 * element. Screen mounts itself into the renderer root on construction, so
 * this bridge renders no host element — slot content is managed imperatively
 * through the widget ref (screen.header.add(...), screen.body.add(...)).
 */
export function CoreCanvas({ options, widgetRef }: CoreCanvasProps) {
  const renderer: CliRenderer = useRuntime();
  const optionsRef = useRef(options);
  optionsRef.current = options;
  const inner = useRef<Screen | null>(null);

  useEffect(() => {
    const screen = new Screen(renderer, optionsRef.current);
    inner.current = screen;
    return () => {
      screen.destroy();
      inner.current = null;
    };
  }, []);

  useEffect(() => {
    if (widgetRef) {
      widgetRef.current = inner.current;
    }
  });

  return null;
}
