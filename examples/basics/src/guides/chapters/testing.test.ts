import { describe, expect, test } from "vitest";
import { TestBed } from "@tinker/testing";
import { Testing } from "./testing.ts";

describe("the chapter on testing", () => {
  test("starts with the component and its test", () => {
    const fixture = TestBed.component(Testing)
      .build();
    const blocks = fixture.root.queryAll("pre.code")
      .map((block) => block.element.textContent);
    expect(blocks[0])
      .toContain("export class GreetingComponent");
    expect(blocks[1])
      .toContain("TestBed.inputs({ name: \"Ada\" })");
    fixture.destroy();
  });

  test("gives each part of testing its own section", () => {
    const fixture = TestBed.component(Testing)
      .build();
    const headings = fixture.root.queryAll("h2")
      .map((heading) => heading.text());
    expect(headings)
      .toEqual([
        "The simplest use",
        "Services and tokens",
        "Mocks",
        "Fake resources",
        "Fake mutations",
        "Directives",
        "Waiting and timers",
      ]);
    fixture.destroy();
  });
});
