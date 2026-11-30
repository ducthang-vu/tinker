import { describe, expect, test } from "vitest";
import { TestBed } from "@tinker/testing";
import { RoutesAndNavigation } from "./routes.ts";

describe("the chapter on routes and navigation", () => {
  test("starts with the router's package and the two pages", () => {
    const fixture = TestBed.component(RoutesAndNavigation)
      .build();
    const blocks = fixture.root.queryAll("pre.code")
      .map((block) => block.element.textContent);
    expect(blocks[0])
      .toContain("\"@tinker/router\": \"*\"");
    expect(blocks[1])
      .toBe("tinker generate component home\ntinker generate component about");
    fixture.destroy();
  });

  test("gives each part of routing its own section", () => {
    const fixture = TestBed.component(RoutesAndNavigation)
      .build();
    const headings = fixture.root.queryAll("h2")
      .map((heading) => heading.text());
    expect(headings)
      .toEqual([
        "The simplest use",
        "Parameters",
        "Navigating from code",
        "Links that show the current page",
        "Lazy routes",
        "A URL no route takes",
        "Guards and redirects",
      ]);
    fixture.destroy();
  });
});
