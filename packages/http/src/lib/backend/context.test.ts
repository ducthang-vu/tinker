import { describe, expect, test } from "vitest";
import { HttpContext, HttpContextToken } from "../../index.ts";

const SKIP_AUTH = new HttpContextToken("SKIP_AUTH", () => false);
const TAGS = new HttpContextToken<string[]>("TAGS", () => []);

describe("HttpContext", () => {
  test("the empty context sets nothing, and gives each token's default", () => {
    const context = HttpContext.empty();
    expect(context.has(SKIP_AUTH))
      .toBe(false);
    expect(context.get(SKIP_AUTH))
      .toBe(false);
  });

  test("set gives a new context with the value, and leaves the old one as it was", () => {
    const empty = HttpContext.empty();
    const context = empty.set(SKIP_AUTH, true);
    expect(context.get(SKIP_AUTH))
      .toBe(true);
    expect(context.has(SKIP_AUTH))
      .toBe(true);
    expect(empty.has(SKIP_AUTH))
      .toBe(false);
  });

  test("a token set to its default value is set", () => {
    const context = HttpContext.empty()
      .set(SKIP_AUTH, false);
    expect(context.has(SKIP_AUTH))
      .toBe(true);
  });

  test("set keeps the other values, and a second set of a token replaces the first", () => {
    const context = HttpContext.empty()
      .set(SKIP_AUTH, true)
      .set(TAGS, ["a"])
      .set(TAGS, ["b"]);
    expect(context.get(SKIP_AUTH))
      .toBe(true);
    expect(context.get(TAGS))
      .toEqual(["b"]);
  });

  test("delete gives a new context without the token, so its default comes back", () => {
    const context = HttpContext.empty()
      .set(SKIP_AUTH, true);
    const deleted = context.delete(SKIP_AUTH);
    expect(deleted.has(SKIP_AUTH))
      .toBe(false);
    expect(deleted.get(SKIP_AUTH))
      .toBe(false);
    expect(context.get(SKIP_AUTH))
      .toBe(true);
  });

  test("a default is made on each lookup, so an array default is never shared", () => {
    const context = HttpContext.empty();
    const first = context.get(TAGS);
    first.push("changed");
    expect(context.get(TAGS))
      .toEqual([]);
  });

  test("two tokens with the same name are different keys", () => {
    const other = new HttpContextToken("SKIP_AUTH", () => false);
    const context = HttpContext.empty()
      .set(SKIP_AUTH, true);
    expect(context.get(other))
      .toBe(false);
  });
});
