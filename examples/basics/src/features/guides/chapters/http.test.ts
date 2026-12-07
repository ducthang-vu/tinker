import { describe, expect, test } from "vitest";
import { TestBed } from "@tinker/testing";
import { HttpRequests } from "./http.ts";

describe("the chapter on sending HTTP requests", () => {
  test("starts with the package and the default providers", () => {
    const fixture = TestBed.component(HttpRequests)
      .build();
    const blocks = fixture.root.queryAll("pre.code")
      .map((block) => block.element.textContent);
    expect(blocks[0])
      .toContain("\"@tinker/http\": \"*\"");
    expect(blocks[1])
      .toContain("providers: HTTP_PROVIDERS");
    fixture.destroy();
  });

  test("shows a QUERY resource, with a body", () => {
    const fixture = TestBed.component(HttpRequests)
      .build();
    const blocks = fixture.root.queryAll("pre.code")
      .map((block) => block.element.textContent);
    expect(blocks.some((block) => block?.includes("method: \"QUERY\"")))
      .toBe(true);
    fixture.destroy();
  });

  test("gives each part of requests its own section", () => {
    const fixture = TestBed.component(HttpRequests)
      .build();
    const headings = fixture.root.queryAll("h2")
      .map((heading) => heading.text());
    expect(headings)
      .toEqual([
        "The simplest use",
        "A request that depends on a signal",
        "Reading with a body: QUERY",
        "Failures",
        "Changing data with a mutation",
        "Interceptors",
        "A service: HttpClient",
        "Testing requests",
      ]);
    fixture.destroy();
  });

  test("sends from a service with HttpClient, and tests with the harness", () => {
    const fixture = TestBed.component(HttpRequests)
      .build();
    const blocks = fixture.root.queryAll("pre.code")
      .map((block) => block.element.textContent);
    expect(blocks.some((block) => block?.includes("inject(HttpClient)")))
      .toBe(true);
    expect(blocks.some((block) => block?.includes("new HttpTestingHarness(fixture)")))
      .toBe(true);
    expect(blocks.some((block) => block?.includes("HTTP_BACKEND")))
      .toBe(false);
    fixture.destroy();
  });
});
