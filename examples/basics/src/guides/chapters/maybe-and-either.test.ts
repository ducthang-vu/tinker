import { describe, expect, test } from "vitest";
import { TestBed } from "@tinker/testing";
import { MaybeAndEither } from "./maybe-and-either.ts";

describe("the chapter on values that may be missing or fail", () => {
  test("starts with the package and the lookup", () => {
    const fixture = TestBed.component(MaybeAndEither)
      .build();
    const blocks = fixture.root.queryAll("pre.code")
      .map((block) => block.element.textContent);
    expect(blocks[0])
      .toContain("\"@tinker/functional\": \"*\"");
    expect(blocks[1])
      .toContain("fromNullable(USERS.get(id))");
    fixture.destroy();
  });

  test("gives each part of values that may be missing its own section", () => {
    const fixture = TestBed.component(MaybeAndEither)
      .build();
    const headings = fixture.root.queryAll("h2")
      .map((heading) => heading.text());
    expect(headings)
      .toEqual([
        "The simplest use",
        "An operation that may fail",
        "Steps on the success path",
        "Composing functions",
        "Where the rest is",
      ]);
    fixture.destroy();
  });
});
