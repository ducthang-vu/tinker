import { afterEach, describe, expect, test, vi } from "vitest";
import {
  DEV_MODE,
  DEV_WARNING,
  DOCUMENT,
  inject,
  Injector,
  provide,
  runInInjectionContext,
  type Provider,
} from "@tinker/core";
import { toPromise } from "@tinker/functional";
import { HttpClient } from "../client/client.ts";
import { HTTP_PROVIDERS } from "../providers.ts";
import { HTTP_TRANSPORT, type HttpTransport } from "./backend.ts";
import { HTTP_INTERCEPTORS, type HttpInterceptor } from "./interceptors.ts";
import { PAGE_COOKIES } from "./page-cookies.ts";
import { HTTP_XSRF_CONFIG } from "./xsrf.ts";

/** A transport that answers 204, and records the headers of each call. */
function recorder() {
  const headers: Record<string, string>[] = [];
  const transport: HttpTransport = async (_url, init) => {
    headers.push(Object.fromEntries(new Headers(init.headers)));
    return new Response(null, { status: 204 });
  };
  return { headers, transport };
}

/** The client over `transport`, with the default providers and `extra` before them. */
function clientOver(transport: HttpTransport, ...extra: Provider[]): HttpClient {
  const { injector } = Injector.create({
    providers: [
      provide(HTTP_TRANSPORT, { useValue: transport }),
      ...extra,
      provide(DOCUMENT, { useValue: document }),
      ...HTTP_PROVIDERS,
    ],
  });
  return runInInjectionContext(injector, () => inject(HttpClient));
}

/** The client over `transport`, with `page` as the app's document and `cookies` as its cookies. */
function clientWithPage(transport: HttpTransport, page: Document, cookies = ""): HttpClient {
  const { injector } = Injector.create({
    providers: [
      provide(HTTP_TRANSPORT, { useValue: transport }),
      provide(DOCUMENT, { useValue: page }),
      provide(PAGE_COOKIES, { useValue: () => cookies }),
      ...HTTP_PROVIDERS,
    ],
  });
  return runInInjectionContext(injector, () => inject(HttpClient));
}

/** Sets a cookie of the page, until the test ends. */
function setCookie(name: string, value: string): void {
  document.cookie = `${name}=${value}; path=/`;
}

afterEach(() => {
  for (const name of ["XSRF-TOKEN", "csrftoken"]) {
    document.cookie = `${name}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT`;
  }
});

describe("the XSRF interceptor, on by default", () => {
  test("copies the cookie into the header on a request that changes data", async () => {
    setCookie("XSRF-TOKEN", "a%20b");
    const { headers, transport } = recorder();
    const http = clientOver(transport);
    await toPromise(http.post("/todos", {}));
    await toPromise(http.put("/todos/1", {}));
    await toPromise(http.patch("/todos/1", {}));
    await toPromise(http.delete("/todos/1"));
    await toPromise(http.request("PURGE", "/cache"));
    expect(headers.map((sent) => sent["x-xsrf-token"]))
      .toEqual(["a b", "a b", "a b", "a b", "a b"]);
  });

  test("adds nothing on a read", async () => {
    setCookie("XSRF-TOKEN", "t0k3n");
    const { headers, transport } = recorder();
    const http = clientOver(transport);
    await toPromise(http.get("/todos"));
    await toPromise(http.query("/todos", {}));
    await toPromise(http.request("HEAD", "/todos"));
    await toPromise(http.request("OPTIONS", "/todos"));
    expect(headers.every((sent) => !("x-xsrf-token" in sent)))
      .toBe(true);
  });

  test("adds nothing without the cookie, or when it is empty", async () => {
    const { headers, transport } = recorder();
    const http = clientOver(transport);
    await toPromise(http.post("/todos", {}));
    setCookie("XSRF-TOKEN", "");
    await toPromise(http.post("/todos", {}));
    expect(headers.every((sent) => !("x-xsrf-token" in sent)))
      .toBe(true);
  });

  test("sends the token to the page's own origin only", async () => {
    setCookie("XSRF-TOKEN", "t0k3n");
    const { headers, transport } = recorder();
    const http = clientOver(transport);
    const own = new URL(document.URL).origin;
    await toPromise(http.post(`${own}/todos`, {}));
    await toPromise(http.post("https://other.example/todos", {}));
    await toPromise(http.post("//other.example/todos", {}));
    expect(headers.map((sent) => sent["x-xsrf-token"]))
      .toEqual(["t0k3n", undefined, undefined]);
  });

  test("an interceptor listed after HTTP_PROVIDERS sees the header", async () => {
    setCookie("XSRF-TOKEN", "t0k3n");
    const seen: (string | undefined)[] = [];
    const look: HttpInterceptor = (request, next) => {
      seen.push(request.headers["X-XSRF-TOKEN"]);
      return next(request);
    };
    const { injector } = Injector.create({
      providers: [
        provide(HTTP_TRANSPORT, { useValue: recorder().transport }),
        provide(DOCUMENT, { useValue: document }),
        ...HTTP_PROVIDERS,
        provide(HTTP_INTERCEPTORS, { useValue: look }),
      ],
    });
    await toPromise(runInInjectionContext(injector, () => inject(HttpClient))
      .post("/todos", {}));
    expect(seen)
      .toEqual(["t0k3n"]);
  });

  test("keeps a header the request sets itself, in any case", async () => {
    setCookie("XSRF-TOKEN", "t0k3n");
    const { headers, transport } = recorder();
    const http = clientOver(transport);
    await toPromise(http.post("/todos", {}, { headers: { "x-XSRF-token": "mine" } }));
    expect(headers[0]?.["x-xsrf-token"])
      .toBe("mine");
  });
});

describe("HTTP_XSRF_CONFIG", () => {
  test("renames the cookie and the header", async () => {
    setCookie("csrftoken", "django");
    setCookie("XSRF-TOKEN", "ignored");
    const { headers, transport } = recorder();
    const config = { cookieName: "csrftoken", headerName: "X-CSRFToken" };
    const http = clientOver(transport, provide(HTTP_XSRF_CONFIG, { useValue: config }));
    await toPromise(http.post("/todos", {}));
    expect(headers[0])
      .toMatchObject({ "x-csrftoken": "django" });
    expect(headers[0]?.["x-xsrf-token"])
      .toBeUndefined();
  });

  test("turns the interceptor off", async () => {
    setCookie("XSRF-TOKEN", "t0k3n");
    const { headers, transport } = recorder();
    const http = clientOver(transport, provide(HTTP_XSRF_CONFIG, { useValue: { enabled: false } }));
    await toPromise(http.post("/todos", {}));
    expect(headers[0]?.["x-xsrf-token"])
      .toBeUndefined();
  });

  test("sends no token where the app provides no DOCUMENT, as on a server", async () => {
    setCookie("XSRF-TOKEN", "t0k3n");
    const { headers, transport } = recorder();
    const { injector } = Injector.create({
      providers: [provide(HTTP_TRANSPORT, { useValue: transport }), ...HTTP_PROVIDERS],
    });
    const http = runInInjectionContext(injector, () => inject(HttpClient));
    await toPromise(http.post("/todos", {}));
    expect(headers.every((sent) => !("x-xsrf-token" in sent)))
      .toBe(true);
  });

  test("reads the page through DOCUMENT when it is provided", async () => {
    const page = document.implementation.createHTMLDocument("app");
    Object.defineProperty(page, "cookie", { value: "XSRF-TOKEN=from-the-page" });
    Object.defineProperty(page, "URL", { value: "https://app.example/start" });
    Object.defineProperty(page, "baseURI", { value: "https://app.example/start" });
    const { headers, transport } = recorder();
    const http = clientOver(transport, provide(DOCUMENT, { useValue: page }));
    await toPromise(http.post("/todos", {}));
    await toPromise(http.post(`${new URL(document.URL).origin}/todos`, {}));
    expect(headers.map((sent) => sent["x-xsrf-token"]))
      .toEqual(["from-the-page", undefined]);
  });
});

describe("the XSRF interceptor, over a document without cookies or URL", () => {
  /** A document as a server DOM gives it: a base URI, but no cookie and no URL. */
  function serverPage(fields: { cookie?: string; URL?: string }): Document {
    return { baseURI: "http://localhost/", ...fields } as unknown as Document;
  }

  test.each([
    ["no cookie", serverPage({ URL: "http://localhost/" })],
    ["no URL", serverPage({ cookie: "XSRF-TOKEN=t0k3n" })],
    ["neither", serverPage({})],
  ])("sends no token and does not throw, with %s", async (_case, page) => {
    const { headers, transport } = recorder();
    const http = clientWithPage(transport, page);
    await toPromise(http.post("/todos", {}));
    expect(headers.map((sent) => "x-xsrf-token" in sent))
      .toEqual([false]);
  });
});

describe("the XSRF interceptor, over a server document that carries the request", () => {
  /** A server document holding the URL of the request it answers. */
  function requestPage(URL: string): Document {
    return { baseURI: URL, URL } as unknown as Document;
  }

  test("sends the token from the request's cookies to the page's own origin", async () => {
    const { headers, transport } = recorder();
    const http = clientWithPage(transport, requestPage("http://localhost/app"), "XSRF-TOKEN=a%20b");
    await toPromise(http.post("/todos", {}));
    expect(headers.map((sent) => sent["x-xsrf-token"]))
      .toEqual(["a b"]);
  });

  test("never sends the token to another origin", async () => {
    const { headers, transport } = recorder();
    const http = clientWithPage(transport, requestPage("http://localhost/app"), "XSRF-TOKEN=a%20b");
    await toPromise(http.post("https://other.test/todos", {}));
    expect(headers.map((sent) => "x-xsrf-token" in sent))
      .toEqual([false]);
  });
});

describe("the XSRF interceptor, in development", () => {
  /** The client over `transport`, in development when `dev`, warning into `warnings`. */
  function devClient(
    transport: HttpTransport,
    dev: boolean,
    page: Document | undefined,
    warnings: string[],
  ): HttpClient {
    const { injector } = Injector.create({
      providers: [
        provide(HTTP_TRANSPORT, { useValue: transport }),
        provide(DEV_MODE, { useValue: dev }),
        provide(DEV_WARNING, { useValue: (message: string) => warnings.push(message) }),
        ...(page === undefined ? [] : [provide(DOCUMENT, { useValue: page })]),
        ...HTTP_PROVIDERS,
      ],
    });
    return runInInjectionContext(injector, () => inject(HttpClient));
  }

  test("warns about a write with no token, and no page", async () => {
    const warnings: string[] = [];
    await toPromise(devClient(recorder().transport, true, undefined, warnings)
      .post("/todos", {}));
    expect(warnings)
      .toHaveLength(1);
    expect(warnings[0])
      .toContain("POST /todos");
  });

  test("warns about a write to the page's origin with no cookie", async () => {
    const warnings: string[] = [];
    const page = {
      baseURI: "http://localhost/",
      cookie: "",
      URL: "http://localhost/app",
    } as unknown as Document;
    await toPromise(devClient(recorder().transport, true, page, warnings)
      .post("/todos", {}));
    expect(warnings)
      .toHaveLength(1);
  });

  test("says nothing when the token is sent, or the write is not due one", async () => {
    const warnings: string[] = [];
    const page = {
      baseURI: "http://localhost/",
      cookie: "XSRF-TOKEN=t",
      URL: "http://localhost/app",
    } as unknown as Document;
    const http = devClient(recorder().transport, true, page, warnings);
    await toPromise(http.post("/todos", {}));
    await toPromise(http.get("/todos"));
    await toPromise(http.post("https://other.test/todos", {}));
    expect(warnings)
      .toEqual([]);
  });

  test("says nothing over a header the request sets itself, or outside development", async () => {
    const warnings: string[] = [];
    const http = devClient(recorder().transport, true, undefined, warnings);
    await toPromise(http.post("/todos", {}, { headers: { "X-XSRF-TOKEN": "mine" } }));
    const quiet = devClient(recorder().transport, false, undefined, warnings);
    await toPromise(quiet.post("/todos", {}));
    expect(warnings)
      .toEqual([]);
  });
});

describe("the XSRF warning, without a DEV_WARNING", () => {
  test("goes to console.warn", async () => {
    const spy = vi.spyOn(console, "warn")
      .mockImplementation(() => {});
    const { injector } = Injector.create({
      providers: [
        provide(HTTP_TRANSPORT, { useValue: recorder().transport }),
        provide(DEV_MODE, { useValue: true }),
        ...HTTP_PROVIDERS,
      ],
    });
    const http = runInInjectionContext(injector, () => inject(HttpClient));
    await toPromise(http.post("/todos", {}));
    expect(spy)
      .toHaveBeenCalledWith(expect.stringContaining("POST /todos"));
    spy.mockRestore();
  });
});
