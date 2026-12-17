import { describe, expect, test } from "vitest";
import type { CompiledNode } from "../internal/template/compile.ts";
import { TemplateSyntaxError } from "../internal/template/tinker-parser.ts";
import { TemplateCompileError } from "../internal/template/compile-error.ts";
import { compileSource } from "./compile-source.ts";
import { match, type Either, Left, Right, valueOrThrow } from "@tinker/functional";

const item = { selector: "tk-item", isComponent: true };

/** The error of a left result, or fails the test when the result is right. */
function errorOf(result: Either<readonly CompiledNode[], Error>): Error {
  return match(result, { Left: (error) => error, Right: () => {
    throw new Error("expected an error, got compiled nodes");
  } });
}

describe("compileSource", () => {
  test("is right, with the compiled nodes, for a template that compiles", () => {
    const result = compileSource(`<p>Hi {{ name() }}</p><tk-item label="x"></tk-item>`, [item]);
    expect(match(result, { Left: () => false, Right: () => true }))
      .toBe(true);
    expect(valueOrThrow(result))
      .toHaveLength(2);
  });

  test("is right for a template with no imports", () => {
    expect(match(compileSource("<p>plain</p>"), { Left: () => false, Right: () => true }))
      .toBe(true);
  });

  test("is left with the syntax error for markup that does not parse", () => {
    const error = errorOf(compileSource("<div>\n<p></p>"));
    expect(error)
      .toBeInstanceOf(TemplateSyntaxError);
    expect(error.message)
      .toBe("1:1: <div> is never closed");
  });

  test("is left with the compiler's error for an invalid interpolation", () => {
    const error = errorOf(compileSource("<p>{{ a + }}</p>"));
    expect(error)
      .not.toBeInstanceOf(TemplateSyntaxError);
    expect(error)
      .toBeInstanceOf(Error);
  });

  test("is left when an element matches two components", () => {
    const error = errorOf(compileSource("<tk-a></tk-a>", [
      { selector: "tk-a", isComponent: true },
      { selector: "tk-a", isComponent: true },
    ]));
    expect(error.message)
      .toContain("matches several components");
  });

  test("is left when an import has an invalid selector", () => {
    const error = errorOf(compileSource("<p></p>", [{ selector: "", isComponent: false }]));
    expect(error)
      .toBeInstanceOf(Error);
  });
});

describe("compile errors and their place", () => {
  test("a compile error carries the span of the text it is in, nested in an element", () => {
    const error = errorOf(compileSource("<div>\n<p>{{ a + }}</p></div>"));
    expect(error)
      .toBeInstanceOf(TemplateCompileError);
    expect((error as TemplateCompileError).span)
      .toEqual({ start: 9, end: 18 });
  });

  describe("every syntax error of a template", () => {
    test("is reported together, from compileSource", () => {
      const error = errorOf(compileSource("<p a=></p><div>x</span></div>"));
      expect(error)
        .toBeInstanceOf(TemplateSyntaxError);
      expect(error.message)
        .toBe("1:6: expected an attribute value (at 1:6); </span> does not close <div> (at 1:17)");
    });
  });
});

// Each test takes about a second alone, and over 4 s on a busy CI runner: past the default 5 s.
describe("compileSource: deep nesting", { timeout: 30_000 }, () => {
  // A nesting this deep overflowed the call stack before the passes were trampolined.
  const depth = 30000;

  /** The depth of the first element chain of `nodes`, walked in a loop. */
  function levelsOf(nodes: readonly CompiledNode[]): number {
    let levels = 0;
    let node: CompiledNode | undefined = nodes[0];
    while (node?.kind === "element") {
      levels += 1;
      node = node.children[0];
    }
    expect(node?.kind)
      .toBe("text");
    return levels;
  }

  test("elements nested 30,000 deep compile, with no error", () => {
    const nodes = valueOrThrow(compileSource("<b>".repeat(depth) + "x" + "</b>".repeat(depth)));
    expect(levelsOf(nodes))
      .toBe(depth);
  });

  test("@if blocks nested 30,000 deep compile, with no error", () => {
    const source = "@if (ok()) { ".repeat(depth) + "x" + " }".repeat(depth);
    const nodes = valueOrThrow(compileSource(source));
    let levels = 0;
    let node: CompiledNode | undefined = nodes[0];
    while (node?.kind === "match") {
      levels += 1;
      // Each body starts with the space before the next @if, so the block is found by its kind.
      node = node.cases[0]!.body.find((child) => child.kind === "match");
    }
    expect(levels)
      .toBe(depth);
  });

  test("a name declared twice, deep down, is still an error", () => {
    const source = "<b>".repeat(depth) + "<i #x></i><i #x></i>" + "</b>".repeat(depth);
    const error = errorOf(compileSource(source));
    expect(error.message)
      .toBe("#x is already declared in this template");
  });

  test("a template declaration deep down compiles, with no error", () => {
    const source = "<b>".repeat(depth) + "<template #t>x</template>" + "</b>".repeat(depth);
    expect(valueOrThrow(compileSource(source)))
      .toHaveLength(1);
  });
});
