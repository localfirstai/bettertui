import { Input, InputEvents, type InputOptions, RenderableEvents } from "@bettertui/core";
import type { BoxProps } from "@bettertui/react";
import { useEffect } from "react";
import { HostBox } from "./host";
import { useWidget, useWidgetEvents } from "./useWidget";

export interface CoreInputProps {
  /** Layout and style for the host box wrapping the widget. */
  host?: BoxProps;
  /** Widget constructor options (placeholder, colors, password, ...). */
  options?: InputOptions;
  /** Imperative access to the mounted widget. */
  widgetRef?: { current: Input | null };
  onInput?: (value: string) => void;
  onEnter?: (value: string) => void;
  onFocused?: () => void;
  onBlurred?: () => void;
}

/** Bridges the core `Input` widget into a React element. */
export function CoreInput({
  host,
  options,
  widgetRef,
  onInput,
  onEnter,
  onFocused,
  onBlurred,
}: CoreInputProps) {
  const { hostRef, widgetRef: inner } = useWidget(Input, options ?? {}, { width: "100%" });

  useEffect(() => {
    if (widgetRef) {
      widgetRef.current = inner.current;
    }
  });

  useWidgetEvents(inner, {
    [InputEvents.INPUT]: (value: string) => onInput?.(value),
    [InputEvents.ENTER]: (value: string) => onEnter?.(value),
    [RenderableEvents.FOCUSED]: () => onFocused?.(),
    [RenderableEvents.BLURRED]: () => onBlurred?.(),
  });

  return <HostBox hostRef={hostRef} flexDirection="column" {...host} />;
}
