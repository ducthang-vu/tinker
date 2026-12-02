import { describe, expect, test } from "vitest";
import { HttpContext, HttpContextToken, HttpRequest } from "../../index.ts";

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
