import { describe, expect, test } from "vitest";
import { HttpContext, HttpContextToken } from "./context.ts";
import { HttpRequest } from "./request.ts";

const TAG = new HttpContextToken("TAG", () => "none");

describe("HttpRequest", () => {
  test("what a caller leaves out is filled in: no headers, no body, an empty context", () => {
    const request = new HttpRequest("GET", "/a");
    expect(request.method)
      .toBe("GET");
    expect(request.url)
      .toBe("/a");
    expect(request.headers)
      .toEqual({});
    expect(request.body)
      .toBeUndefined();
    expect(request.responseType)
      .toBe("auto");
    expect(request.context.get(TAG))
      .toBe("none");
  });

  test("the options are kept as given", () => {
    const context = new HttpContext()
      .set(TAG, "given");
    const request = new HttpRequest("POST", "/a", { headers: { a: "1" }, body: { b: 2 }, context });
    expect(request.headers)
      .toEqual({ a: "1" });
    expect(request.body)
      .toEqual({ b: 2 });
    expect(request.context)
      .toBe(context);
  });
});

describe("HttpRequest.clone", () => {
  const context = new HttpContext()
    .set(TAG, "kept");
  const original = new HttpRequest("POST", "/a", { headers: { a: "1" }, body: "x", context });

  test("with no update, every field is kept, the context too", () => {
    const copy = original.clone();
    expect(copy)
      .not
      .toBe(original);
    expect(copy)
      .toEqual(original);
    expect(copy.context)
      .toBe(context);
  });

  test("each field of the update replaces this one's, and the original is unchanged", () => {
    const other = new HttpContext()
      .set(TAG, "other");
    const copy = original.clone({
      method: "PUT",
      url: "/b",
      headers: { c: "3" },
      body: "y",
      responseType: "blob",
      context: other,
    });
    expect(copy.responseType)
      .toBe("blob");
    expect(original.responseType)
      .toBe("auto");
    /** The fields of a request, with the TAG of its context. */
    const fields = (request: HttpRequest) =>
      [request.method, request.url, request.headers, request.body, request.context.get(TAG)];
    expect(fields(copy))
      .toEqual(["PUT", "/b", { c: "3" }, "y", "other"]);
    expect(fields(original))
      .toEqual(["POST", "/a", { a: "1" }, "x", "kept"]);
  });

  test("a body key set to undefined removes the body; other fields set to undefined are kept", () => {
    const copy = original.clone({ body: undefined, url: undefined, context: undefined });
    expect(copy.body)
      .toBeUndefined();
    expect(copy.url)
      .toBe("/a");
    expect(copy.context)
      .toBe(context);
  });
});

describe("the params of an HttpRequest", () => {
  test("none are given: the URL is sent as written", () => {
    const request = new HttpRequest("GET", "/a");
    expect(request.params)
      .toEqual({});
    expect(request.urlWithParams)
      .toBe("/a");
  });

  test("they are encoded and added after a ?, numbers and booleans as their text", () => {
    const request = new HttpRequest("GET", "/todos", { params: { q: "milk & eggs", page: 2, done: false } });
    expect(request.urlWithParams)
      .toBe("/todos?q=milk+%26+eggs&page=2&done=false");
    expect(request.url)
      .toBe("/todos");
  });

  test("several values are repeated keys, and undefined or no values leave the param out", () => {
    const request = new HttpRequest("GET", "/todos", {
      params: { tag: ["a", "b"], owner: undefined, none: [] },
    });
    expect(request.urlWithParams)
      .toBe("/todos?tag=a&tag=b");
  });

  test("a URL that already has a query gets the params after an &", () => {
    const request = new HttpRequest("GET", "/todos?sort=asc", { params: { page: 1 } });
    expect(request.urlWithParams)
      .toBe("/todos?sort=asc&page=1");
  });

  test("the params go before a fragment", () => {
    expect(new HttpRequest("GET", "/doc#top", { params: { v: 2 } }).urlWithParams)
      .toBe("/doc?v=2#top");
    expect(new HttpRequest("GET", "/doc?a=1#top", { params: { v: 2 } }).urlWithParams)
      .toBe("/doc?a=1&v=2#top");
  });

  test("params that all leave themselves out leave the URL as written", () => {
    expect(new HttpRequest("GET", "/todos?sort=asc", { params: { page: undefined } }).urlWithParams)
      .toBe("/todos?sort=asc");
  });

  test("clone keeps the params and the fetch options, or replaces them", () => {
    const original = new HttpRequest("GET", "/a", { params: { p: 1 }, fetchOptions: { credentials: "include" } });
    expect(original.clone().urlWithParams)
      .toBe("/a?p=1");
    expect(original.clone().fetchOptions)
      .toEqual({ credentials: "include" });
    const copy = original.clone({ params: { q: 2 }, fetchOptions: { cache: "no-store" } });
    expect([copy.urlWithParams, copy.fetchOptions])
      .toEqual(["/a?q=2", { cache: "no-store" }]);
  });

  test("the fetch options are empty when none are given", () => {
    expect(new HttpRequest("GET", "/a").fetchOptions)
      .toEqual({});
  });
});

describe("the timeout of a request", () => {
  test("is undefined when none is given, and clone keeps it or replaces it", () => {
    expect(new HttpRequest("GET", "/a").timeout)
      .toBeUndefined();
    const original = new HttpRequest("GET", "/a", { timeout: 5000 });
    expect(original.clone().timeout)
      .toBe(5000);
    expect(original.clone({ timeout: 100 }).timeout)
      .toBe(100);
  });
});
