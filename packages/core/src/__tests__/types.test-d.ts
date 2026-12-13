import { describe, expectTypeOf, it } from "vitest";
import type {
  AnsiGridCell,
  BorderSide,
  BoxOptions,
  CliRenderer,
  Command,
  NapiEngine,
  TestRendererSetup,
} from "../index";
import {
  ansiToTextGrid,
  type CommandBuffer,
  createEngine,
  createTestRenderer,
  parseAnsiGrid,
  stripAnsi,
} from "../index";

describe("@bettertui/core public types", () => {
  it("types command buffer and native factories", () => {
    expectTypeOf<CommandBuffer>().toHaveProperty("push");
    expectTypeOf<CommandBuffer["drain"]>().returns.toEqualTypeOf<Command[]>();
    expectTypeOf(createEngine).returns.toEqualTypeOf<NapiEngine>();
  });

  it("types renderable options and testing helpers", () => {
    expectTypeOf<BoxOptions["border"]>().toEqualTypeOf<boolean | BorderSide[] | undefined>();
    expectTypeOf<BoxOptions["title"]>().toEqualTypeOf<string | undefined>();
    expectTypeOf(createTestRenderer).returns.resolves.toEqualTypeOf<TestRendererSetup>();
    expectTypeOf<TestRendererSetup["renderer"]>().toEqualTypeOf<CliRenderer>();
    expectTypeOf(parseAnsiGrid).returns.toEqualTypeOf<AnsiGridCell[][]>();
    expectTypeOf(ansiToTextGrid).returns.toEqualTypeOf<string[]>();
    expectTypeOf(stripAnsi).returns.toBeString();
  });
});
