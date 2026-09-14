import type { CliRenderer } from "@bettertui/core";
import { useRuntime } from "@bettertui/react";
import { type RefObject, useEffect, useRef } from "react";
import type { WidgetEmitter } from "./events";
import type { HostInstance } from "./host";
import type { WidgetCtor } from "./widgetTypes";

/**
 * Creates a core widget class instance under a React host element.
 *
 * The returned host ref must be attached to the element the widget should
 * live under (usually a `HostBox`). On mount the widget's native node is
 * appended below the host node; on unmount the widget is destroyed with it.
 *
 * @param Ctor   core widget class (e.g. `Input`)
 * @param create constructor options, captured on mount
 * @param fill   layout constraints that make the widget fill its host
 */
export function useWidget<T extends { nodeId: number; destroy: () => void }, O>(
  Ctor: WidgetCtor<T, O>,
  create: O,
  fill?: Record<string, unknown>,
) {
  const renderer: CliRenderer = useRuntime();
  const widgetRef = useRef<T | null>(null);
  const hostRef = useRef<HostInstance | null>(null);
  const createRef = useRef(create);
  const fillRef = useRef(fill);
  createRef.current = create;
  fillRef.current = fill;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) {
      return;
    }
    const widget = new Ctor(renderer, { ...fillRef.current, ...createRef.current } as O);
    renderer.appendChild(host.nativeId, widget.nodeId);
    widgetRef.current = widget;
    return () => {
      widget.destroy();
      widgetRef.current = null;
    };
  }, []);

  return { hostRef, widgetRef, renderer };
}

type EventMap = Record<string, (...args: never[]) => void>;

/**
 * Subscribes to a mounted widget's events for the component lifetime.
 *
 * Handler identities may change across renders; the latest ones are always
 * invoked because the bound callbacks read from a ref.
 */
export function useWidgetEvents<T extends WidgetEmitter>(
  widgetRef: RefObject<T | null>,
  events: EventMap,
): void {
  const handlersRef = useRef(events);
  handlersRef.current = events;

  const names = Object.keys(events).join("\u0000");
  useEffect(() => {
    const widget = widgetRef.current;
    if (!widget) {
      return;
    }
    const bound: Array<[string, (...args: unknown[]) => void]> = [];
    for (const name of names.split("\u0000")) {
      if (!name) continue;
      const cb = (...args: unknown[]) => {
        (handlersRef.current[name] as ((...a: unknown[]) => void) | undefined)?.(...args);
      };
      widget.on(name, cb);
      bound.push([name, cb]);
    }
    return () => {
      for (const [name, cb] of bound) {
        widget.off(name, cb);
      }
    };
  }, []);
}
