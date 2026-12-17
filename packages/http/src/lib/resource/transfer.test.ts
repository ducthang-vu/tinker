import { describe, expect, test } from "vitest";
import {
  Component,
  DEV_MODE,
  Injector,
  provide,
  renderToString,
  runInInjectionContext,
  TransferState,
  type Provider,
} from "@tinker/core";
import { Left, Right, Some } from "@tinker/functional";
import { tick } from "../../../../core/src/view/internal/test-support.ts";
import {
  FetchHttpBackend,
  HTTP_BACKEND,
  HTTP_TRANSPORT,
  type HttpTransport,
} from "../backend/backend.ts";
import { HttpRequest } from "../backend/request.ts";
import { HTTP_PROVIDERS } from "../providers.ts";
import { httpResource } from "./resource.ts";
import { transferKey } from "./transfer.ts";

/** A transport that answers `body` as JSON, and records the URLs it was sent. */
function jsonTransport(body: unknown) {
  const urls: string[] = [];
  const transport: HttpTransport = async (url) => {
    urls.push(url);
    return new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } });
  };
  return { urls, transport };
}

/** Runs `create` in an injector with the backend over `transport`, and `providers`. */
function inApp<T>(
  transport: HttpTransport,
  create: () => T,
  providers: readonly Provider[] = [],
): T {
  const { injector } = Injector.create({
    providers: [
      ...providers,
      provide(HTTP_BACKEND, { useClass: FetchHttpBackend }),
      provide(HTTP_TRANSPORT, { useValue: transport }),
    ],
  });
  return runInInjectionContext(injector, create);
}

/** A browser's store, holding `values` as a server render wrote them. */
function browserStore(values: Readonly<Record<string, unknown>>): TransferState {
  return new TransferState(new Map(Object.entries(values)
    .map(([key, value]) => [key, { value }])));
}

describe("transferKey", () => {
  test("is the verb and the URL, with the params in name order", () => {
    expect(transferKey(new HttpRequest("GET", "/todos", { params: { size: 10, page: 2, q: "a" } })))
      .toBe("GET /todos?page=2&q=a&size=10");
    expect(transferKey(new HttpRequest("GET", "/todos", { params: { a: 1, b: 2 } })))
      .toBe("GET /todos?a=1&b=2");
  });

  test("ends with the body as JSON, with the keys in order at every depth", () => {
    const one = new HttpRequest("POST", "/graphql", { body: { variables: { b: 1, a: 2 }, query: "q" } });
    const two = new HttpRequest("POST", "/graphql", { body: { query: "q", variables: { a: 2, b: 1 } } });
    expect(transferKey(one))
      .toBe("POST /graphql {\"query\":\"q\",\"variables\":{\"a\":2,\"b\":1}}");
    expect(transferKey(two))
      .toBe(transferKey(one));
  });

  test("keeps an array's order", () => {
    expect(transferKey(new HttpRequest("QUERY", "/q", { body: [2, 1] })))
      .toBe("QUERY /q [2,1]");
  });
});

describe("httpResource with transfer", () => {
  test("on the server, sets the body it loads under the request's key", async () => {
    const { transport } = jsonTransport([{ id: 1 }]);
    const store = TransferState.recording();
    inApp(transport, () =>
      httpResource("/todos", { default: [] }), [provide(TransferState, { useValue: store })]);
    await tick();
    expect(store.get("GET /todos"))
      .toEqual(Some.of([{ id: 1 }]));
  });

  test("on the server, does not set a body that is not JSON, such as a login page with 200", async () => {
    const page = "<!DOCTYPE html><title>Log in</title>";
    const transport: HttpTransport = async () =>
      new Response(page, { headers: { "content-type": "text/html; charset=utf-8" } });
    const store = TransferState.recording();
    const books = inApp(transport, () =>
      httpResource<unknown>("/books", { default: [] }), [provide(TransferState, { useValue: store })]);
    await tick();
    expect(books.value())
      .toBe(page);
    expect(store.empty())
      .toBe(true);
  });

  test("on the server, does not set an empty body, which has no content type", async () => {
    const transport: HttpTransport = async () => new Response(null);
    const store = TransferState.recording();
    inApp(transport, () =>
      httpResource<unknown>("/nothing", { default: null }), [provide(TransferState, { useValue: store })]);
    await tick();
    expect(store.empty())
      .toBe(true);
  });

  test("on the server, does not set a body that parse refuses", async () => {
    const { transport } = jsonTransport({ not: "a list" });
    const store = TransferState.recording();
    const todos = inApp(transport, () =>
      httpResource<readonly unknown[]>("/todos", {
        default: [],
        ssr: "transfer",
        parse: (body) => Array.isArray(body) ? Right.of(body) : Left.of(new Error("not a list")),
      }), [provide(TransferState, { useValue: store })]);
    await tick();
    expect(todos.state())
      .toBe("failed");
    expect(store.empty())
      .toBe(true);
  });

  test("on the server, sets the text of a resource that asked for text, whatever its type", async () => {
    const transport: HttpTransport = async () =>
      new Response("<p>hi</p>", { headers: { "content-type": "text/html" } });
    const store = TransferState.recording();
    inApp(transport, () =>
      httpResource("/snippet", { default: "", ssr: "transfer", responseType: "text" }), [
      provide(TransferState, { useValue: store }),
    ]);
    await tick();
    expect(store.get("GET /snippet"))
      .toEqual(Some.of("<p>hi</p>"));
  });

  test("in the browser, starts with the value the server set, and sends nothing", () => {
    const { urls, transport } = jsonTransport([]);
    const store = browserStore({ "GET /todos": [{ id: 1 }] });
    const todos = inApp(transport, () =>
      httpResource("/todos", { default: [] }), [provide(TransferState, { useValue: store })]);
    expect(todos.state())
      .toBe("fetched");
    expect(todos.value())
      .toEqual([{ id: 1 }]);
    expect(urls)
      .toEqual([]);
  });

  test("in the browser, runs parse on the value the server set", () => {
    const store = browserStore({ "GET /day": "2026-12-10" });
    const day = inApp(jsonTransport(null).transport, () =>
      httpResource<Date>("/day", {
        default: new Date(0),
        ssr: "transfer",
        parse: (body) => Right.of(new Date(String(body))),
      }), [provide(TransferState, { useValue: store })]);
    expect(day.value()
      .toISOString())
      .toBe("2026-12-10T00:00:00.000Z");
  });

  test("in the browser, a request the server did not make is sent", async () => {
    const { urls, transport } = jsonTransport([]);
    const store = browserStore({ "GET /todos?page=1": [] });
    inApp(transport, () =>
      httpResource("/todos?page=2", { default: [] }), [provide(TransferState, { useValue: store })]);
    await tick();
    expect(urls)
      .toEqual(["/todos?page=2"]);
  });

  test("without a TransferState in the injector, loads as usual", async () => {
    const { urls, transport } = jsonTransport([]);
    inApp(transport, () => httpResource("/todos", { default: [] }));
    await tick();
    expect(urls)
      .toEqual(["/todos"]);
  });

  test("with a response type that is not JSON data, throws in development", () => {
    expect(() => inApp(jsonTransport(null).transport, () =>
      httpResource("/file", { default: undefined, ssr: "transfer", responseType: "blob" }), [
      provide(DEV_MODE, { useValue: true }),
      provide(TransferState, { useValue: TransferState.recording() }),
    ]))
      .toThrow("ssr \"transfer\" takes a response type of \"auto\" or \"text\", not \"blob\"");
  });

  test("with a response type that is not JSON data, skips it on a server outside development", async () => {
    const { urls, transport } = jsonTransport(null);
    const store = TransferState.recording();
    inApp(transport, () =>
      httpResource("/file", { default: "", ssr: "transfer", responseType: "arrayBuffer" }), [
      provide(DEV_MODE, { useValue: false }),
      provide(TransferState, { useValue: store }),
    ]);
    await tick();
    expect(urls)
      .toEqual([]);
    expect(store.empty())
      .toBe(true);
  });

  test("by default, skips a response type that is not JSON data on a server, without an error", async () => {
    const { urls, transport } = jsonTransport(null);
    const file = inApp(transport, () => httpResource("/file", { default: undefined, responseType: "blob" }), [
      provide(DEV_MODE, { useValue: true }),
      provide(TransferState, { useValue: TransferState.recording() }),
    ]);
    await tick();
    expect([urls, file.state()])
      .toEqual([[], "loading"]);
  });
});

describe("httpResource, with ssr \"skip\"", () => {
  test("sends nothing on a server, and stays loading with its default", async () => {
    const { urls, transport } = jsonTransport([1]);
    const store = TransferState.recording();
    const todos = inApp(transport, () => httpResource("/todos", { default: [], ssr: "skip" }), [
      provide(TransferState, { useValue: store }),
    ]);
    await tick();
    expect([urls, todos.state(), todos.value(), store.empty()])
      .toEqual([[], "loading", [], true]);
  });

  test("loads in the browser, and takes nothing a server render wrote", async () => {
    const { urls, transport } = jsonTransport([2]);
    const todos = inApp(transport, () => httpResource("/todos", { default: [], ssr: "skip" }), [
      provide(TransferState, { useValue: browserStore({ "GET /todos": [1] }) }),
    ]);
    await tick();
    expect([urls, todos.value()])
      .toEqual([["/todos"], [2]]);
  });

  test("does not hold up a server render", async () => {
    @Component({ selector: "tk-app", template: "<p>{{ todos.state() }}</p>" })
    class Todos {
      readonly todos = httpResource("/todos", { default: [], ssr: "skip" });
    }
    const page = window.document.implementation.createHTMLDocument("");
    page.body.innerHTML = "<tk-app></tk-app>";
    const { html } = await renderToString(Todos, {
      document: page,
      providers: [
        provide(HTTP_TRANSPORT, { useValue: jsonTransport([]).transport }),
        ...HTTP_PROVIDERS,
      ],
    });
    expect(html)
      .toContain("<p>loading</p>");
  });
});

test("a page rendered on the server starts the browser's resource with its value", async () => {
  @Component({ selector: "tk-app", template: "<p>{{ user.value().name }}</p>" })
  class Profile {
    readonly user = httpResource<{ name: string }>("/user", { default: { name: "loading" } });
  }
  const page = window.document.implementation.createHTMLDocument("");
  page.body.innerHTML = "<tk-app></tk-app>";
  await renderToString(Profile, {
    document: page,
    providers: [provide(HTTP_TRANSPORT, { useValue: jsonTransport({ name: "Ada" }).transport }), ...HTTP_PROVIDERS],
  });
  const { urls, transport } = jsonTransport({ name: "Bob" });
  const user = inApp(transport, () =>
    httpResource<{ name: string }>("/user", { default: { name: "loading" } }), [
    provide(TransferState, { useValue: TransferState.fromPage(page) }),
  ]);
  expect(user.value())
    .toEqual({ name: "Ada" });
  expect(urls)
    .toEqual([]);
});
