import { ScrollBox, type ScrollBoxOptions } from "@bettertui/core";
import type { BoxProps } from "@bettertui/react";
import { useEffect } from "react";
import { HostBox } from "./host";
import { useWidget } from "./useWidget";

export interface CoreScrollBoxProps {
  /** Layout and style for the host box wrapping the widget. */
  host?: BoxProps;
  /** Widget constructor options (viewport, scrollbar, sticky scroll, ...). */
  options?: ScrollBoxOptions;
  /** Imperative access to the mounted widget. */
  widgetRef?: { current: ScrollBox | null };
}

/**
 * Bridges the core `ScrollBox` widget into a React element.
 *
 * ScrollBox content is managed imperatively through the exposed widget ref
 * (appendChild on its content box, scrollTop, and so on).
 */
export function CoreScrollBox({ host, options, widgetRef }: CoreScrollBoxProps) {
  const { hostRef, widgetRef: inner } = useWidget(ScrollBox, options ?? {});

  useEffect(() => {
    if (widgetRef) {
      widgetRef.current = inner.current;
    }
  });

  return <HostBox hostRef={hostRef} flexDirection="column" {...host} />;
}
