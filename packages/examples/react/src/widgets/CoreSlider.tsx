import { Slider, SliderEvents, type SliderOptions } from "@bettertui/core";
import type { BoxProps } from "@bettertui/react";
import { useEffect, useRef } from "react";
import { HostBox } from "./host";
import { useWidget, useWidgetEvents } from "./useWidget";

export interface CoreSliderProps {
  /** Layout and style for the host box wrapping the widget. */
  host?: BoxProps;
  /** Widget constructor options (range, orientation, colors, ...). */
  options?: Omit<SliderOptions, "onChange">;
  /** Imperative access to the mounted widget. */
  widgetRef?: { current: Slider | null };
  onChange?: (value: number) => void;
}

/** Bridges the core `Slider` widget into a React element. */
export function CoreSlider({ host, options, widgetRef, onChange }: CoreSliderProps) {
  const { hostRef, widgetRef: inner } = useWidget(Slider, options ?? {});
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    const widget = inner.current;
    if (widget) {
      // biome-ignore lint/suspicious/noExplicitAny: Slider accepts an onChange callback option
      (widget as any).onChange = (value: number) => onChangeRef.current?.(value);
    }
  }, [inner]);

  useEffect(() => {
    if (widgetRef) {
      widgetRef.current = inner.current;
    }
  });

  useWidgetEvents(inner, {
    [SliderEvents.CHANGE]: (value: number) => onChangeRef.current?.(value),
  });

  return <HostBox hostRef={hostRef} flexDirection="column" {...host} />;
}
