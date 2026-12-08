import { describe, expect, test } from "vitest";
import { TestBed } from "@tinker/testing";
import { Templates } from "./templates.ts";

describe("the chapter on expressive templates", () => {
  test("starts with the if block, then the match block", () => {
    const fixture = TestBed.component(Templates)
      .build();
    const blocks = fixture.root.queryAll("pre.code")
      .map((block) => block.element.textContent);
    expect(blocks[0])
      .toContain("@if (count() > 0) {");
    expect(blocks[1])
      .toContain("@match status() {");
    fixture.destroy();
  });

  test("gives each form its own section", () => {
    const fixture = TestBed.component(Templates)
      .build();
    const headings = fixture.root.queryAll("h2")
      .map((heading) => heading.text());
    expect(headings)
      .toEqual([
        "The simplest use",
        "Choosing between cases with match",
        "Lists",
        "Names inside a template",
        "Calling functions",
        "Composing functions with flow",
        "Piping a value into a function",
        "Template variables",
        "Keeping templates readable",
      ]);
    fixture.destroy();
  });
});
