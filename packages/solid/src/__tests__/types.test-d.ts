import type { Accessor } from "solid-js";
import { describe, expectTypeOf, it } from "vitest";
import type { BetterTUIElementType, Root, TerminalDimensions, UseFocusResult } from "../index";
import { createRoot, useFocus, useTerminalDimensions } from "../index";

describe("@bettertui/solid public types", () => {
  it("exposes root factory, hooks, and element types", () => {
    expectTypeOf(createRoot).returns.toEqualTypeOf<Root>();
    expectTypeOf<Root>().toHaveProperty("render");
    expectTypeOf<Root>().toHaveProperty("unmount");
    expectTypeOf<"box">().toExtend<BetterTUIElementType>();
    expectTypeOf(useFocus).returns.toEqualTypeOf<UseFocusResult>();
    expectTypeOf(useTerminalDimensions).returns.toEqualTypeOf<Accessor<TerminalDimensions>>();
  });
});
