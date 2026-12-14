import { nested } from "./test-builder.ts";
import { describe, expect, test } from "vitest";
import { match, valueOrThrow } from "@tinker/functional";
import { parseAppPath, ParseError } from "./app-path-parse.ts";
import type { Route } from "../router/route.ts";
import type { AppPath } from "./app-path.ts";

class Page {}

const ROOT: Route = nested({
  path: "",
  component: Page }, [
  nested({
    path: "todos",
    component: Page }, [
    { path: "", component: Page },
    { path: ":id", component: Page },
  ]),
  { path: "home", component: Page },
]);

/** The app path a URL names, which the test expects to parse. */
function parsed(url: string) {
  return valueOrThrow(parseAppPath(ROOT, url));
}

/** The ParseError of a URL the test expects to fail, or undefined when it parses. */
function failureOf(url: string): ParseError | undefined {
  return match<AppPath, ParseError, ParseError | undefined>(parseAppPath(ROOT, url), {
    Left: (error) => error,
    Right: () => undefined,
  });
}

describe("parsing a URL from the root", () => {
  test("a URL that a route takes is an app path, with its segments as the route gives them", () => {
    expect(parsed("/todos/7").segments)
      .toEqual([
        { kind: "segment", value: "todos" },
        { kind: "param", name: "id", value: "7" },
      ]);
  });

  test("the query and the fragment are read, and the fragment is decoded", () => {
    const path = parsed("/home?a=1#top%20half");
    expect(path.query)
      .toEqual({ a: "1" });
    expect(path.fragment)
      .toBe("top half");
  });

  test("a URL with no fragment has none", () => {
    expect(parsed("/home").fragment)
      .toBeUndefined();
  });

  test("a URL no route takes is a Left with a no-route ParseError, naming its last segment", () => {
    expect(failureOf("/nowhere"))
      .toBeInstanceOf(ParseError);
    expect(failureOf("/todos/7/extra")?.at)
      .toBe("extra");
  });

  test("the root URL names the root, and is a Left when no route takes the root", () => {
    expect(failureOf("/"))
      .toBeInstanceOf(ParseError);
  });

  test("a malformed part is a Left with a malformed ParseError", () => {
    expect(failureOf("/home%E0%A4%A")?.reason)
      .toBe("MALFORMED");
  });
});

describe("the same URL in the router is the same URL in the builder", () => {
  test("a path with an empty route takes the URL of its parent", () => {
    expect(parsed("/todos").segments)
      .toEqual([{ kind: "segment", value: "todos" }]);
  });
});

test("a URL under a lazy route whose children are not loaded is parsed as written", () => {
  const root: Route = nested({
    path: "",
    component: Page }, [{ path: "lazy", loadChildren: () => new Promise(() => undefined) }]);
  expect(valueOrThrow(parseAppPath(root, "/lazy/7/x")).segments)
    .toEqual([
      { kind: "segment", value: "lazy" },
      { kind: "segment", value: "7" },
      { kind: "segment", value: "x" },
    ]);
});
