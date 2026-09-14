import { Textarea, type TextareaOptions } from "@bettertui/core";
import type { BoxProps } from "@bettertui/react";
import { useEffect } from "react";
import { HostBox } from "./host";
import { useWidget } from "./useWidget";

export interface CoreTextareaProps {
  /** Layout and style for the host box wrapping the widget. */
  host?: BoxProps;
  /** Widget constructor options (initial value, placeholder, wrap mode, ...). */
  options?: TextareaOptions;
  /** Imperative access to the mounted widget. */
  widgetRef?: { current: Textarea | null };
}

/** Bridges the core `Textarea` widget into a React element. */
export function CoreTextarea({ host, options, widgetRef }: CoreTextareaProps) {
  const { hostRef, widgetRef: inner } = useWidget(Textarea, options ?? {});

  useEffect(() => {
    if (widgetRef) {
      widgetRef.current = inner.current;
    }
  });

  return <HostBox hostRef={hostRef} flexDirection="column" {...host} />;
}
