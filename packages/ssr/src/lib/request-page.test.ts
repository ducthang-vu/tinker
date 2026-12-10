// @vitest-environment node
import { describe, expect, test } from "vitest";
import { originOf, requestPage } from "./request-page.ts";

describe("originOf", () => {
  test("is the Host header over http", () => {
    expect(originOf({ host: "example.com:3000" }))
      .toBe("http://example.com:3000");
  });

  test("takes the scheme a proxy names, the first when there are several", () => {
    expect(originOf({ "host": "example.com", "x-forwarded-proto": "https, http" }))
      .toBe("https://example.com");
  });

  test("is localhost when the request has no Host header", () => {
    expect(originOf({}))
      .toBe("http://localhost");
  });
});

describe("requestPage", () => {
  const url = new URL("https://example.com/tinker/it/guides?x=1");

  test("has the request's URL, and its <base> resolved against it", () => {
    const page = requestPage(
      "<!doctype html><html><head><base href=\"/tinker/it/\"></head><body></body></html>",
      url,
    );

    expect(page.URL)
      .toBe("https://example.com/tinker/it/guides?x=1");
    expect(page.baseURI)
      .toBe("https://example.com/tinker/it/");
    expect(page.querySelector("base")
      ?.getAttribute("href"))
      .toBe("/tinker/it/");
  });

  test("has the request's URL as its base when the page has no <base>", () => {
    const page = requestPage("<!doctype html><html><body></body></html>", url);

    expect(page.baseURI)
      .toBe("https://example.com/tinker/it/guides?x=1");
  });
});
