import { describe, expectTypeOf, it } from "vitest";
import type {
  ColorValue,
  FlexDirection,
  LayoutConstraints,
  Style,
  Theme,
  ValidationResult,
} from "../index";
import { isValidColor, mergeTheme, validate } from "../index";

describe("@bettertui/shared public types", () => {
  it("exposes valid layout and style constraint shapes", () => {
    expectTypeOf<FlexDirection>().toEqualTypeOf<
      "row" | "column" | "row-reverse" | "column-reverse"
    >();
    expectTypeOf<LayoutConstraints>().toExtend<{ flexDirection?: FlexDirection }>();
    expectTypeOf<Style>().toExtend<{ fg?: ColorValue; bg?: ColorValue; bold?: boolean }>();
  });

  it("types validation and theme helpers accurately", () => {
    expectTypeOf(isValidColor).returns.toBeBoolean();
    expectTypeOf(validate).returns.toEqualTypeOf<ValidationResult>();
    expectTypeOf(mergeTheme).returns.toEqualTypeOf<Theme>();
  });
});
