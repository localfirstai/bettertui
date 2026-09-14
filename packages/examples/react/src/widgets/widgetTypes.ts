import type { CliRenderer } from "@bettertui/core";

/**
 * Constructor signature shared by all core widget classes.
 */
export interface WidgetCtor<T, O> {
  new (renderer: CliRenderer, options: O): T;
}
