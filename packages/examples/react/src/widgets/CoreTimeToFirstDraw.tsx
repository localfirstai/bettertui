import { TimeToFirstDraw } from "@bettertui/core";
import type { BoxProps } from "@bettertui/react";
import { HostBox } from "./host";
import { useWidget } from "./useWidget";

export interface CoreTimeToFirstDrawProps {
  /** Layout and style for the host box wrapping the widget. */
  host?: BoxProps;
}

/** Bridges the core `TimeToFirstDraw` telemetry widget into a React element. */
export function CoreTimeToFirstDraw({ host }: CoreTimeToFirstDrawProps) {
  const { hostRef } = useWidget(TimeToFirstDraw, {});
  return <HostBox hostRef={hostRef} flexDirection="column" {...host} />;
}
