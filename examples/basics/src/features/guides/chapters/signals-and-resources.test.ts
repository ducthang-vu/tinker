import { describe, expect, test } from "vitest";
import { TestBed } from "@tinker/testing";
import { SignalsAndResources } from "./signals-and-resources.ts";

describe("the chapter on signals and resources", () => {
  test("starts with the counter, a signal and a computed value", () => {
    const fixture = TestBed.component(SignalsAndResources)
      .build();
    const blocks = fixture.root.queryAll("pre.code")
      .map((block) => block.element.textContent);
    expect(blocks[0])
      .toContain("readonly count = signal(0);");
    expect(blocks[0])
      .toContain("computed(");
    fixture.destroy();
  });

  test("gives each part of signals and resources its own section", () => {
    const fixture = TestBed.component(SignalsAndResources)
      .build();
    const headings = fixture.root.queryAll("h2")
      .map((heading) => heading.text());
    expect(headings)
      .toEqual([
        "The simplest use",
        "Writing a signal",
        "Effects",
        "Loading data with a resource",
        "A load that depends on signals",
        "Lazy resources",
        "Writing a resource by hand",
        "Changing data with a mutation",
        "Keeping the page in step",
      ]);
    fixture.destroy();
  });
});
