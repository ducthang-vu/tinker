import { describe, expect, test } from "vitest";
import { TestBed } from "@tinker/testing";
import { WritingAComponent } from "./writing-a-component.ts";

describe("the chapter on writing a component", () => {
  test("starts with the generator, then the component it writes", () => {
    const fixture = TestBed.component(WritingAComponent)
      .build();
    const blocks = fixture.root.queryAll("pre.code")
      .map((block) => block.element.textContent);
    expect(blocks[0])
      .toBe("tinker generate component greeting");
    expect(blocks[2])
      .toContain("selector: \"app-greeting\"");
    fixture.destroy();
  });

  test("gives each part of a component its own section", () => {
    const fixture = TestBed.component(WritingAComponent)
      .build();
    const headings = fixture.root.queryAll("h2")
      .map((heading) => heading.text());
    expect(headings)
      .toEqual([
        "The simplest use",
        "What the generator writes",
        "The template",
        "Styles",
        "Inputs: data in",
        "Outputs: events out",
        "State: signals",
        "Services and providers",
        "Testing",
      ]);
    fixture.destroy();
  });

  test("shows the samples as written, with the markup they use", () => {
    const fixture = TestBed.component(WritingAComponent)
      .build();
    const text = fixture.root.queryAll("pre.code")
      .map((block) => block.element.textContent)
      .join("\n");
    expect(text)
      .toContain("@map items; let item; track item.id");
    expect(text)
      .toContain("input<number>()");
    expect(text)
      .toContain("this.rated.emit(stars);");
    fixture.destroy();
  });
});
