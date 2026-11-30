import { describe, expect, test } from "vitest";
import { TestBed } from "@tinker/testing";
import { ServicesAndInjection } from "./services.ts";

describe("the chapter on services and injection", () => {
  test("starts with the generator, then the service it writes", () => {
    const fixture = TestBed.component(ServicesAndInjection)
      .build();
    const blocks = fixture.root.queryAll("pre.code")
      .map((block) => block.element.textContent);
    expect(blocks[0])
      .toBe("tinker generate service cart");
    expect(blocks[1])
      .toContain("export class CartService");
    fixture.destroy();
  });

  test("gives each part of injection its own section", () => {
    const fixture = TestBed.component(ServicesAndInjection)
      .build();
    const headings = fixture.root.queryAll("h2")
      .map((heading) => heading.text());
    expect(headings)
      .toEqual([
        "The simplest use",
        "Where a service lives",
        "Configuration: tokens and providers",
        "Cleanup",
        "Testing a service",
      ]);
    fixture.destroy();
  });
});
