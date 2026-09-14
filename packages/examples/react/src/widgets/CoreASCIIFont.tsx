import { ASCIIFont, type ASCIIFontOptions } from "@bettertui/core";
import type { BoxProps } from "@bettertui/react";
import { useEffect } from "react";
import { HostBox } from "./host";
import { useWidget } from "./useWidget";

export interface CoreASCIIFontProps {
  /** Layout and style for the host box wrapping the widget. */
  host?: BoxProps;
  /** Widget constructor options (text, font, colors, ...). */
  options?: ASCIIFontOptions;
  /** Imperative access to the mounted widget. */
  widgetRef?: { current: ASCIIFont | null };
}

/** Bridges the core `ASCIIFont` banner widget into a React element. */
export function CoreASCIIFont({ host, options, widgetRef }: CoreASCIIFontProps) {
  const { hostRef, widgetRef: inner } = useWidget(ASCIIFont, options ?? {});

  useEffect(() => {
    if (widgetRef) {
      widgetRef.current = inner.current;
    }
  });

  return <HostBox hostRef={hostRef} flexDirection="column" {...host} />;
}
