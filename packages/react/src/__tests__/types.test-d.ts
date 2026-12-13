import { describe, expectTypeOf, it } from "vitest";
import type {
  BetterTUIElementType,
  BorderSide,
  BoxProps,
  InputProps,
  Root,
  TerminalDimensions,
  TextProps,
} from "../index";
import { createRoot, useTerminalDimensions } from "../index";

describe("@bettertui/react public types", () => {
  it("exposes root factory and JSX prop contracts", () => {
    expectTypeOf(createRoot).returns.toEqualTypeOf<Root>();
    expectTypeOf<Root>().toHaveProperty("render");
    expectTypeOf<Root>().toHaveProperty("unmount");
    expectTypeOf<"box">().toExtend<BetterTUIElementType>();
    expectTypeOf<"text">().toExtend<BetterTUIElementType>();
    expectTypeOf<BoxProps["border"]>().toEqualTypeOf<boolean | BorderSide[] | undefined>();
    expectTypeOf<TextProps["fg"]>().toEqualTypeOf<string | undefined>();
    expectTypeOf<InputProps["placeholder"]>().toEqualTypeOf<string | undefined>();
    expectTypeOf(useTerminalDimensions).returns.toEqualTypeOf<TerminalDimensions>();
  });
});
