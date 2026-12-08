import { describe, expect, test } from "vitest";
import { isEventAttribute, isSafeUrlValue, isUrlAttribute } from "./url-safety.ts";

describe("isSafeUrlValue", () => {
  test("allows any scheme other than javascript, and relative URLs", () => {
    for (const url of ["https://example.com/a", "http://example.com", "mailto:a@b.c",
      "tel:+15550100", "sms:+15550100", "ftp://example.com/x", "app://open/page",
      "/docs/page", "page.html", "#top", "//example.com/x"]) {
      expect(isSafeUrlValue("href", url), url)
        .toBe(true);
    }
  });

  test("refuses javascript URLs, whatever the case or stray characters", () => {
    for (const url of ["javascript:alert(1)", "JavaScript:alert(1)", "java\tscript:alert(1)",
      " javascript:alert(1)", "java\nscript:alert(1)"]) {
      expect(isSafeUrlValue("href", url), url)
        .toBe(false);
    }
  });

  test("refuses a data URL on a link, and any data URL that is not a media file", () => {
    expect(isSafeUrlValue("href", "data:image/png;base64,AAAA"))
      .toBe(false);
    expect(isSafeUrlValue("src", "data:text/html,<b>x</b>"))
      .toBe(false);
    expect(isSafeUrlValue("src", "data:image/svg+xml;base64,AAAA"))
      .toBe(false);
  });

  test("allows a base64 image, video or audio data URL on a media attribute", () => {
    expect(isSafeUrlValue("src", "data:image/png;base64,AAAA=="))
      .toBe(true);
    expect(isSafeUrlValue("poster", "data:video/mp4;base64,AAAA"))
      .toBe(true);
    expect(isSafeUrlValue("src", "data:audio/mp3;base64,AAAA"))
      .toBe(true);
  });

  test("checks every candidate of srcset, and every URL of ping", () => {
    expect(isSafeUrlValue("srcset", "a.png 1x, data:image/png;base64,AAAA 2x"))
      .toBe(true);
    expect(isSafeUrlValue("srcset", "a.png 1x, javascript:alert(1) 2x"))
      .toBe(false);
    expect(isSafeUrlValue("ping", "https://a.example/x https://b.example/y"))
      .toBe(true);
    expect(isSafeUrlValue("ping", "https://a.example/x javascript:alert(1)"))
      .toBe(false);
  });

  test("refuses a URL that does not parse", () => {
    expect(isSafeUrlValue("href", "http://[::"))
      .toBe(false);
  });
});

describe("isUrlAttribute and isEventAttribute", () => {
  test("recognises URL attributes regardless of case", () => {
    expect([isUrlAttribute("href"), isUrlAttribute("SRC"), isUrlAttribute("title")])
      .toEqual([true, true, false]);
  });

  test("refuses any name starting with on, since any of them may be a handler", () => {
    expect([isEventAttribute("onclick"), isEventAttribute("OnLoad"), isEventAttribute("title")])
      .toEqual([true, true, false]);
    expect(isEventAttribute("one"))
      .toBe(true);
  });
});
