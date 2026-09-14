import { Select, SelectEvents, type SelectOption, type SelectOptions } from "@bettertui/core";
import type { BoxProps } from "@bettertui/react";
import { useEffect } from "react";
import { HostBox } from "./host";
import { useWidget, useWidgetEvents } from "./useWidget";

export interface CoreSelectProps {
  /** Layout and style for the host box wrapping the widget. */
  host?: BoxProps;
  /** Widget constructor options (colors, scrolling, initial state, ...). */
  options?: SelectOptions;
  /** Replaces the option list when it changes (drives filtering). */
  selectOptions?: SelectOption[];
  /** Moves the selection when the value changes. */
  selectedIndex?: number;
  /** Sets an explicit row height for the widget. */
  height?: number;
  /** Imperative access to the mounted widget. */
  widgetRef?: { current: Select | null };
  onSelectionChange?: (index: number, option: SelectOption) => void;
  onSelect?: (index: number, option: SelectOption) => void;
}

/** Bridges the core `Select` widget into a React element. */
export function CoreSelect({
  host,
  options,
  selectOptions,
  selectedIndex,
  height,
  widgetRef,
  onSelectionChange,
  onSelect,
}: CoreSelectProps) {
  const { hostRef, widgetRef: inner } = useWidget(Select, options ?? {});

  useEffect(() => {
    if (widgetRef) {
      widgetRef.current = inner.current;
    }
  });

  useEffect(() => {
    const widget = inner.current;
    if (widget && selectOptions) {
      widget.options = selectOptions;
    }
  }, [selectOptions, inner]);

  useEffect(() => {
    const widget = inner.current;
    if (widget && selectedIndex !== undefined) {
      widget.selectedIndex = selectedIndex;
    }
  }, [selectedIndex, inner]);

  useEffect(() => {
    const widget = inner.current;
    if (widget && height !== undefined) {
      widget.height = height;
    }
  }, [height, inner]);

  useWidgetEvents(inner, {
    [SelectEvents.SELECTION_CHANGED]: (index: number, option: SelectOption) =>
      onSelectionChange?.(index, option),
    [SelectEvents.ITEM_SELECTED]: (index: number, option: SelectOption) =>
      onSelect?.(index, option),
  });

  return <HostBox hostRef={hostRef} flexDirection="column" {...host} />;
}
