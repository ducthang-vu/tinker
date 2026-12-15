import { describe, expect, test } from "vitest";
import { DOCUMENT, inject, Injector, provide, runInInjectionContext, type Provider } from "@tinker/core";
import { toPromise } from "@tinker/functional";
import { HttpClient } from "../client/client.ts";
import { HTTP_PROVIDERS } from "../providers.ts";
import { HTTP_TRANSPORT, type HttpTransport } from "./backend.ts";
import { HTTP_INTERCEPTORS } from "./interceptors.ts";
import { PAGE_COOKIES } from "./page-cookies.ts";
import { cookieInterceptor } from "./session-cookie.ts";

/** A transport that answers 204, and records the headers of each call. */
function recorder() {
  const headers: Record<string, string>[] = [];
  const transport: HttpTransport = async (_url, init) => {
    headers.push(Object.fromEntries(new Headers(init.headers)));
    return new Response(null, { status: 204 });
  };
  return { headers, transport };
}

/** The client over `transport`, with the cookie interceptor and `extra` providers. */
function client(transport: HttpTransport, ...extra: Provider[]): HttpClient {
  const { injector } = Injector.create({
    providers: [
      provide(HTTP_TRANSPORT, { useValue: transport }),
      ...extra,
      ...HTTP_PROVIDERS,
      provide(HTTP_INTERCEPTORS, { useFactory: cookieInterceptor }),
    ],
  });
  return runInInjectionContext(injector, () => inject(HttpClient));
}

/** The providers of a server answering a request with `cookies`, made at `URL`. */
function serverRequest(cookies: string, URL: string): Provider[] {
  return [
    provide(DOCUMENT, { useValue: { baseURI: URL, URL } as unknown as Document }),
    provide(PAGE_COOKIES, { useValue: () => cookies }),
  ];
}

describe("the session cookie interceptor", () => {
  test("sends the page's cookies to the page's own origin", async () => {
    const { headers, transport } = recorder();
    const http = client(transport, ...serverRequest("sid=42; theme=dark", "http://localhost/app"));
    await toPromise(http.get("/me"));
    expect(headers.map((sent) => sent.cookie))
      .toEqual(["sid=42; theme=dark"]);
  });

  test("never sends the cookies to another origin", async () => {
    const { headers, transport } = recorder();
    const http = client(transport, ...serverRequest("sid=42", "http://localhost/app"));
    await toPromise(http.get("https://other.test/me"));
    expect(headers.map((sent) => "cookie" in sent))
      .toEqual([false]);
  });

  test("sends nothing without a page, or when the page has no cookies", async () => {
    const { headers, transport } = recorder();
    await toPromise(client(transport)
      .get("/me"));
    const empty = client(transport, ...serverRequest("", "http://localhost/app"));
    await toPromise(empty.get("/me"));
    expect(headers.map((sent) => "cookie" in sent))
      .toEqual([false, false]);
  });

  test("keeps a Cookie header the request already has", async () => {
    const { headers, transport } = recorder();
    const http = client(transport, ...serverRequest("sid=42", "http://localhost/app"));
    await toPromise(http.get("/me", { headers: { Cookie: "sid=other" } }));
    expect(headers.map((sent) => sent.cookie))
      .toEqual(["sid=other"]);
  });
});
