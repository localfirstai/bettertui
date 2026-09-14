import { TabSelect, TabSelectEvents, type TabSelectOptions } from "@bettertui/core";
import type { BoxProps } from "@bettertui/react";
import { useEffect } from "react";
import { HostBox } from "./host";
import { useWidget, useWidgetEvents } from "./useWidget";

export interface CoreTabSelectProps {
  /** Layout and style for the host box wrapping the widget. */
  host?: BoxProps;
  /** Widget constructor options (tabs, activeIndex, colors, ...). */
  options?: TabSelectOptions;
  /** Imperative access to the mounted widget. */
  widgetRef?: { current: TabSelect | null };
  onSelectionChange?: (index: number, value: unknown) => void;
  onSelect?: (index: number, value: unknown) => void;
}

/** Bridges the core `TabSelect` widget into a React element. */
export function CoreTabSelect({
  host,
  options,
  widgetRef,
  onSelectionChange,
  onSelect,
}: CoreTabSelectProps) {
  const { hostRef, widgetRef: inner } = useWidget(TabSelect, options ?? {});

  useEffect(() => {
    if (widgetRef) {
      widgetRef.current = inner.current;
    }
  });

  useWidgetEvents(inner, {
    [TabSelectEvents.SELECTION_CHANGED]: (index: number, value: unknown) =>
      onSelectionChange?.(index, value),
    [TabSelectEvents.ITEM_SELECTED]: (index: number, value: unknown) => onSelect?.(index, value),
  });

  return <HostBox hostRef={hostRef} flexDirection="column" {...host} />;
}
