import { describe, expect, test } from "vitest";
import { TestBed } from "@tinker/testing";
import { Directives } from "./directives.ts";

describe("the chapter on directives", () => {
  test("starts with the generator, then the directive it writes", () => {
    const fixture = TestBed.component(Directives)
      .build();
    const blocks = fixture.root.queryAll("pre.code")
      .map((block) => block.element.textContent);
    expect(blocks[0])
      .toBe("tinker generate directive highlight");
    expect(blocks[1])
      .toContain("selector: \"[app-highlight]\"");
    fixture.destroy();
  });

  test("gives each part of directives its own section", () => {
    const fixture = TestBed.component(Directives)
      .build();
    const headings = fixture.root.queryAll("h2")
      .map((heading) => heading.text());
    expect(headings)
      .toEqual([
        "The simplest use",
        "Host bindings and listeners",
        "Inputs set by an attribute",
        "Services per element",
        "Mistakes the build catches",
        "Testing a directive",
      ]);
    fixture.destroy();
  });
});
