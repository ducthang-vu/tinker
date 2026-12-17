import { expect, test } from "vitest";
import { valueOrThrow } from "@tinker/functional";
import * as compiler from "./index.ts";

test("the compiler's public API exports exactly these values", () => {
  expect(Object.keys(compiler))
    .toEqual([
      "compileSource",
      "emitCompiled",
      "BUILT_IN_NAMES",
      "forbiddenMembersIn",
      "namesIn",
      "unknownReads",
      "shadowsIn",
      "Selector",
      "spanOfNode",
      "TemplateCompileError",
      "TemplateSyntaxError",
      "TinkerTemplateParser",
    ]);
});

test("spanOfNode gives where each compiled node was written, and nothing for another value", () => {
  const nodes = valueOrThrow(compiler.compileSource("<p>{{ a }}</p>", []));
  const [p] = nodes;
  expect(compiler.spanOfNode(p!))
    .toEqual({ start: 0, end: 14 });
  expect(compiler.spanOfNode({ ...p! }))
    .toBeUndefined();
});
