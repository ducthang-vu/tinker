import { describe, expect, test } from "vitest";
import { argumentsOf, hasChoice, type IcuNode, parseIcu, templateOf } from "./icu.ts";
import type { Part } from "./markers.ts";

const text = (value: string): Part => ({ kind: "text", value });
const placeholder = (expression: string): Part => ({ kind: "placeholder", expression });
const compile = (parts: Part[], locale?: string) => templateOf(parseIcu(parts), locale);

describe("parseIcu", () => {
  test("reads text and placeholders as they are, with no choice", () => {
    expect(parseIcu([text("Hello "), placeholder("name()")]))
      .toEqual([{ kind: "text", value: "Hello " }, { kind: "placeholder", expression: "name()" }]);
    expect(hasChoice(parseIcu([text("Hello")])))
      .toBe(false);
  });

  test("reads a select: its argument and its cases", () => {
    const [node] = parseIcu([text("{gender(), select, female {She} other {They}}")]);
    expect(node)
      .toEqual({
        kind: "choice",
        type: "select",
        argument: "gender()",
        cases: [
          { key: "female", nodes: [{ kind: "text", value: "She" }] },
          { key: "other", nodes: [{ kind: "text", value: "They" }] },
        ],
      });
  });

  test("reads a plural, and # in its cases is its count", () => {
    const [node] = parseIcu([text("{count(), plural, =0 {None} one {# item} other {# items}}")]);
    expect(node)
      .toMatchObject({ kind: "choice", type: "plural", argument: "count()" });
    expect((node as Extract<IcuNode, { kind: "choice" }>).cases[1]!.nodes)
      .toEqual([{ kind: "hash", argument: "count()" }, { kind: "text", value: " item" }]);
  });

  test("a placeholder may sit in a case, and # outside a plural is text", () => {
    const [node] = parseIcu([text("{gender(), select, other {# "), placeholder("name()"), text("}}")]);
    expect((node as Extract<IcuNode, { kind: "choice" }>).cases[0]!.nodes)
      .toEqual([{ kind: "text", value: "# " }, { kind: "placeholder", expression: "name()" }]);
    expect(parseIcu([text("# of 3")]))
      .toEqual([{ kind: "text", value: "# of 3" }]);
  });

  test("an apostrophe escapes a brace, a hash, or another apostrophe", () => {
    expect(parseIcu([text("'{' and '}' and '#' and ''")]))
      .toEqual([{ kind: "text", value: "{ and } and # and '" }]);
  });

  test("an apostrophe before another character is itself", () => {
    expect(parseIcu([text("Don't")]))
      .toEqual([{ kind: "text", value: "Don't" }]);
  });

  test("refuses a block that is not closed", () => {
    expect(() => parseIcu([text("{gender(), select, other {They")]))
      .toThrow("an i18n message has a case with no \"}\" to close it");
    expect(() => parseIcu([text("{gender(), select, other {They}")]))
      .toThrow("an i18n select has no \"}\" to close it");
  });

  test("refuses a closing brace with no opening one", () => {
    expect(() => parseIcu([text("a } b")]))
      .toThrow("write it as '}'");
  });

  test("refuses a block that is neither a plural nor a select", () => {
    expect(() => parseIcu([text("{n, number, integer}")]))
      .toThrow("but only \"plural\" and \"select\" are supported");
  });

  test("refuses a block with no other case", () => {
    expect(() => parseIcu([text("{gender(), select, female {She}}")]))
      .toThrow("of \"gender()\" has no \"other\" case");
  });

  test("refuses a case twice", () => {
    expect(() => parseIcu([text("{g(), select, a {1} a {2} other {3}}")]))
      .toThrow("has the case \"a\" twice");
  });

  test("refuses a case with no name", () => {
    expect(() => parseIcu([text("{g(), select, {1} other {2}}")]))
      .toThrow("has a case with no name");
  });

  test("refuses a plural case that is neither =N nor a CLDR category", () => {
    expect(() => parseIcu([text("{n(), plural, some {x} other {y}}")]))
      .toThrow("\"some\", which is not =N or a CLDR category");
  });

  test("refuses a select case that is not a word", () => {
    expect(() => parseIcu([text("{g(), select, a b {1} other {2}}")]))
      .toThrow("\"a b\", which is not a word");
  });

  test("refuses a placeholder in the argument of a block", () => {
    expect(() => parseIcu([text("{"), placeholder("count()"), text(", plural, other {x}}")]))
      .toThrow("cannot hold a placeholder: count()");
  });

  test("refuses a brace in the argument of a block", () => {
    expect(() => parseIcu([text("{a{b, plural, other {x}}")]))
      .toThrow("cannot hold \"{\"");
  });
});

describe("templateOf", () => {
  test("escapes text, and braces, so the template's blocks do not read them", () => {
    expect(compile([text("A & B < C '{'")]))
      .toBe("A &amp; B &lt; C &#123;");
  });

  test("keeps placeholders as interpolations", () => {
    expect(compile([text("Hi "), placeholder("name()")]))
      .toBe("Hi {{ name() }}");
  });

  test("a select is a @match on its argument, with its other case as the default", () => {
    expect(compile([text("{gender(), select, female {She} other {They}}")]))
      .toBe("@match gender() { @case \"female\" { She } @default { They } }");
  });

  test("a plural is a @match on $plural in the build's locale, with the count for #", () => {
    expect(compile([text("{count(), plural, one {# item} other {# items}}")], "fr"))
      .toBe("@match $plural(count(), \"fr\") { @case \"one\" { {{ count() }} item } @default { {{ count() }} items } }");
  });

  test("a plural with no locale asks $plural for the browser's", () => {
    expect(compile([text("{count(), plural, other {# items}}")]))
      .toBe("@match $plural(count()) { @default { {{ count() }} items } }");
  });

  test("an exact case is an @if before the category", () => {
    expect(compile([text("{count(), plural, =0 {None} one {# item} other {# items}}")], "en"))
      .toBe(
        "@if (count() === 0) { None } @else { @match $plural(count(), \"en\") { @case \"one\" { {{ count() }} item } @default { {{ count() }} items } } }",
      );
  });

  test("a select inside a plural uses the plural's count for #", () => {
    expect(compile([text("{n(), plural, other {{g(), select, other {# left}}}}")], "en"))
      .toBe("@match $plural(n(), \"en\") { @default { @match g() { @default { {{ n() }} left } } } }");
  });

  test("text around a block is kept", () => {
    expect(compile([text("You have {count(), plural, one {one} other {many}} messages")], "en"))
      .toBe("You have @match $plural(count(), \"en\") { @case \"one\" { one } @default { many } } messages");
  });
});

describe("argumentsOf", () => {
  test("lists the placeholders and the arguments of the blocks, in order", () => {
    const nodes = parseIcu([
      text("{count(), plural, other {{g(), select, other {"),
      placeholder("name()"),
      text("}}}}"),
    ]);
    expect(argumentsOf(nodes))
      .toEqual(["count()", "g()", "name()"]);
  });
});

describe("parseIcu: an argument that runs off the end", () => {
  test("a block with no comma after its argument is not closed", () => {
    expect(() => parseIcu([text("{count")]))
      .toThrow("is not closed: the argument of a select or plural has no \",\" after it");
  });
});

describe("a plural with several exact cases", () => {
  test("each exact case is an @if or @else if, before the category", () => {
    expect(compile([text("{n(), plural, =0 {none} =1 {one} other {many}}")], "en"))
      .toBe("@if (n() === 0) { none } @else if (n() === 1) { one } @else { @match $plural(n(), \"en\") { @default { many } } }");
  });
});

describe("tags in an ICU message", () => {
  const tag = (index: number, role: "open" | "close", markup: string): Part => ({ kind: "tag", index, role, markup });

  test("a tag is its label among the arguments, and its markup in the template", () => {
    const parts: Part[] = [tag(0, "open", "<b>"), text("x"), tag(0, "close", "</b>")];
    expect(argumentsOf(parseIcu(parts)))
      .toEqual(["<0>", "</0>"]);
    expect(compile(parts))
      .toBe("<b>x</b>");
  });

  test("a tag cannot be the argument of a select or plural", () => {
    expect(() => parseIcu([text("{"), tag(0, "open", "<b>"), text(", select, other {x}}")]))
      .toThrow("cannot hold a tag: <0>");
  });
});
