import { afterEach, describe, expect, test, vi } from "vitest";
import { parseHTML } from "linkedom";
import { DOCUMENT, inject, Injector, provide, runInInjectionContext } from "@tinker/core";
import { run } from "@tinker/functional";
import { HttpClient } from "../client/client.ts";
import { HTTP_PROVIDERS } from "../providers.ts";
import { HTTP_INTERCEPTORS, type HttpInterceptor } from "./interceptors.ts";

afterEach(() => {
  vi.unstubAllGlobals();
});

/**
 * A page on a server: linkedom, with the base `@tinker/ssr` gives it.
 *
 * @param base The page's base.
 * @returns The page.
 */
function serverPage(base: string): Document {
  const html = `<!doctype html><html><head><base href="${base}"></head><body></body></html>`;
  return parseHTML(html).document as unknown as Document;
}

/**
 * Sends `GET url` through the default providers, with `page` as the DOCUMENT, and gives the URL
 * fetch got.
 *
 * @param url The URL the app writes.
 * @param page The page, or `null` for none.
 * @param interceptors More interceptors.
 * @returns The URL fetch was called with.
 */
async function sentTo(
  url: string,
  page: Document | null,
  interceptors: readonly HttpInterceptor[] = [],
): Promise<string> {
  const fetch = vi.fn(async (_url: string) => new Response("x"));
  vi.stubGlobal("fetch", fetch);
  const { injector } = Injector.create({
    providers: [
      ...(page === null ? [] : [provide(DOCUMENT, { useValue: page })]),
      ...HTTP_PROVIDERS,
      ...interceptors.map((interceptor) => provide(HTTP_INTERCEPTORS, { useValue: interceptor })),
    ],
  });
  const client = runInInjectionContext(injector, () => inject(HttpClient));
  await new Promise<void>((done) => {
    run(client.get(url, { responseType: "text" }), { next: () => done(), error: () => done() });
  });
  return fetch.mock.calls[0]![0];
}

describe("the default transport", () => {
  test("resolves a relative URL against the server's page base", async () => {
    expect(await sentTo("data/books.json?page=2", serverPage("https://example.com/it/")))
      .toBe("https://example.com/it/data/books.json?page=2");
    expect(await sentTo("/api/todos", serverPage("https://example.com/it/")))
      .toBe("https://example.com/api/todos");
  });

  test("keeps an absolute URL", async () => {
    expect(await sentTo("https://api.example.com/todos", serverPage("https://example.com/")))
      .toBe("https://api.example.com/todos");
  });

  test("resolves the URL an interceptor gives: one made absolute is kept", async () => {
    const internal: HttpInterceptor = (request, next) =>
      next(request.clone({ url: `http://api.internal${request.url}` }));
    expect(await sentTo("/api/todos", serverPage("https://example.com/"), [internal]))
      .toBe("http://api.internal/api/todos");
  });

  test("sends the URL as it is with no page, or with a base that is not absolute", async () => {
    expect(await sentTo("/api/todos", null))
      .toBe("/api/todos");
    expect(await sentTo("/api/todos", serverPage("/tinker/")))
      .toBe("/api/todos");
  });
});
