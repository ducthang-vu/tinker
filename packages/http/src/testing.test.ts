import { describe, expect, test } from "vitest";
import { Component, computed, inject, Injector, provide, runInInjectionContext, type Provider } from "@tinker/core";
import { TestBed } from "@tinker/testing";
import { flatMap, fromPromise, run } from "@tinker/functional";
import { HTTP_BACKEND, HTTP_INTERCEPTORS, HTTP_TRANSPORT, HttpError, HttpRequest, httpResource } from "./index.ts";
import type { HttpInterceptor, HttpTransport } from "./index.ts";
import { HttpTestingHarness, memoryTransport, provideHttpTesting, type MemoryTransport } from "./testing.ts";

/** A list of todos, loaded while the component is created. */
@Component({ selector: "tk-todos", template: "<p>{{ shown() }}</p>" })
class Todos {
  private readonly todos = httpResource<{ title: string }[]>("/api/todos", { default: [] });

  protected readonly shown = computed(() =>
    this.todos.state() === "loading"
      ? "Loading"
      : this.todos.value()
        .map((todo) => todo.title)
        .join(", ") || String(this.todos.error()));
}

/** A fixture of the todos, over an in-memory transport, and a harness over it. */
function todosApp(...extra: Provider[]) {
  const fixture = TestBed.providers(...provideHttpTesting(), ...extra)
    .component(Todos)
    .build();
  return { fixture, http: new HttpTestingHarness(fixture) };
}

/** The backend over `transport`, and the transport. */
function backendOf(transport: HttpTransport) {
  const { injector } = Injector.create({
    providers: [provide(HTTP_TRANSPORT, { useValue: transport }), ...provideHttpTesting()],
  });
  return runInInjectionContext(injector, () => ({
    backend: inject(HTTP_BACKEND),
    transport: inject(HTTP_TRANSPORT) as MemoryTransport,
  }));
}

describe("HttpTestingHarness", () => {
  test("a request sent while the component is created is pending, and the answer renders", async () => {
    const { fixture, http } = todosApp();
    expect(fixture.root.text())
      .toBe("Loading");
    expect(http.expectOne("/api/todos").request.method)
      .toBe("GET");
    await http.respond("/api/todos", [{ title: "Milk" }, { title: "Eggs" }]);
    expect(fixture.root.text())
      .toBe("Milk, Eggs");
    http.verify();
    fixture.destroy();
  });

  test("a status that is not 2xx is an HttpError for the app", async () => {
    const { fixture, http } = todosApp();
    await http.respond((request) => request.url.startsWith("/api"), { message: "down" }, { status: 500 });
    expect(fixture.root.text())
      .toBe("HttpError: GET /api/todos: HTTP 500");
    fixture.destroy();
  });

  test("respond waits for a request an async interceptor delays", async () => {
    const late: HttpInterceptor = (request, next) =>
      flatMap(fromPromise(async () => request.clone({ headers: { "x-late": "1" } })), next);
    const { fixture, http } = todosApp(provide(HTTP_INTERCEPTORS, { useValue: late }));
    expect(() => http.expectOne("/api/todos"))
      .toThrow("No pending request matches /api/todos; pending: none. If an interceptor");
    await http.respond("/api/todos", [{ title: "Tea" }]);
    expect(fixture.root.text())
      .toBe("Tea");
    fixture.destroy();
  });

  test("expectOne throws when nothing matches, listing what is pending", () => {
    const { fixture, http } = todosApp();
    expect(() => http.expectOne("/other"))
      .toThrow("No pending request matches /other; pending: GET /api/todos.");
    fixture.destroy();
  });

  test("expectOne throws when several match, and needs no hint", () => {
    const { fixture, http } = todosApp();
    const { backend: b } = backendOf(fixture.get(HTTP_TRANSPORT));
    run(b.handle(new HttpRequest("GET", "/api/todos")), {});
    expect(() => http.expectOne((request) => request.method === "GET"))
      .toThrow(/^2 pending requests match the predicate; pending: GET \/api\/todos, GET \/api\/todos\.$/);
    fixture.destroy();
  });

  test("verify throws while a request is pending, and expectOne lists none when empty", async () => {
    const { fixture, http } = todosApp();
    expect(() => http.verify())
      .toThrow("1 requests were not answered: GET /api/todos");
    await http.respond("/api/todos", []);
    expect(() => http.expectOne("/api/todos"))
      .toThrow("pending: none.");
    fixture.destroy();
  });

  test("two fixtures do not share pending requests", async () => {
    const first = todosApp();
    const second = todosApp();
    await first.http.respond("/api/todos", [{ title: "One" }]);
    expect(second.http.expectOne("/api/todos").cancelled)
      .toBe(false);
    first.fixture.destroy();
    second.fixture.destroy();
  });
});

describe("matching, expectNone and standing answers", () => {
  test("a verb and a URL match both; a field left out takes any", () => {
    const { fixture, http } = todosApp();
    expect(http.expectOne({ method: "GET", url: "/api/todos" }).request.url)
      .toBe("/api/todos");
    expect(http.expectOne({ method: "GET" }).request.url)
      .toBe("/api/todos");
    expect(() => http.expectOne({ method: "DELETE" }))
      .toThrow("No pending request matches DELETE any URL; pending: GET /api/todos.");
    expect(() => http.expectOne({ url: "/other" }))
      .toThrow("No pending request matches any verb /other;");
    fixture.destroy();
  });

  test("expectNone passes when nothing matches, and names what does", async () => {
    const { fixture, http } = todosApp();
    http.expectNone({ method: "POST" });
    expect(() => http.expectNone((request) => request.url.startsWith("/api")))
      .toThrow("Expected no pending request to match the predicate; found: GET /api/todos.");
    await http.respond("/api/todos", []);
    http.expectNone("/api/todos");
    fixture.destroy();
  });

  test("answer answers the pending requests, and each one sent later", async () => {
    const { fixture, http } = todosApp();
    await http.answer("/api/todos", [{ title: "Milk" }]);
    expect(fixture.root.text())
      .toBe("Milk");
    const { backend: b } = backendOf(fixture.get(HTTP_TRANSPORT));
    const later = new Promise((resolve) => {
      run(b.handle(new HttpRequest("GET", "/api/todos")), { ok: resolve });
    });
    expect(await later)
      .toMatchObject({ status: 200, body: [{ title: "Milk" }] });
    http.verify();
    fixture.destroy();
  });

  test("a later answer wins over an earlier one, and a status that is not 2xx is an error", async () => {
    const { fixture, http } = todosApp();
    await http.answer("/api/todos", [{ title: "Milk" }]);
    await http.answer({ method: "GET" }, { message: "down" }, { status: 503 });
    const { backend: b } = backendOf(fixture.get(HTTP_TRANSPORT));
    const failure = new Promise((resolve) => {
      run(b.handle(new HttpRequest("GET", "/api/todos")), { error: resolve });
    });
    expect(String(await failure))
      .toBe("HttpError: GET /api/todos: HTTP 503");
    fixture.destroy();
  });

  test("a request whose signal is already aborted is not answered", async () => {
    const transport = memoryTransport();
    transport.answer(() => true, "ok");
    await expect(transport("/a", { signal: AbortSignal.abort(new Error("early")) }))
      .rejects
      .toThrow("early");
    expect(await (await transport("/b", {})).text())
      .toBe("ok");
  });
});

describe("the URL of a test request", () => {
  test("the query of the URL sent is read back as params, repeated names as arrays", () => {
    const transport = memoryTransport();
    void transport("/todos?q=milk+%26+eggs&tag=a&tag=b", { method: "GET" });
    const [request] = transport.pending();
    expect(request?.request.url)
      .toBe("/todos");
    expect(request?.request.params)
      .toEqual({ q: "milk & eggs", tag: ["a", "b"] });
  });

  test("a URL without a query matches the path, whatever the params", async () => {
    const { fixture, http } = todosApp();
    const { backend: b } = backendOf(fixture.get(HTTP_TRANSPORT));
    run(b.handle(new HttpRequest("GET", "/search", { params: { q: "milk" } })), {});
    expect(http.expectOne("/search").request.params)
      .toEqual({ q: "milk" });
    fixture.destroy();
  });

  test("a URL with a query matches the path and the query, exactly", async () => {
    const { fixture, http } = todosApp();
    const { backend: b } = backendOf(fixture.get(HTTP_TRANSPORT));
    run(b.handle(new HttpRequest("GET", "/search", { params: { q: "milk" } })), {});
    expect(http.expectOne("/search?q=milk").request.url)
      .toBe("/search");
    expect(() => http.expectOne("/search?q=eggs"))
      .toThrow("No pending request matches /search?q=eggs; pending: GET /api/todos, GET /search?q=milk.");
    fixture.destroy();
  });
});

describe("memoryTransport", () => {
  test("records the request with its JSON body parsed back, and answers it", async () => {
    const transport = memoryTransport();
    const sent = transport("/api/todos", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ title: "Milk" }),
    });
    const [request] = transport.pending();
    expect(request?.request)
      .toEqual(new HttpRequest("POST", "/api/todos", {
        headers: { "content-type": "application/json" },
        body: { title: "Milk" },
      }));
    request?.respond({ id: 1 }, { status: 201, headers: { "x-id": "1" } });
    const response = await sent;
    expect(response.status)
      .toBe(201);
    expect(response.headers.get("x-id"))
      .toBe("1");
    expect(await response.json())
      .toEqual({ id: 1 });
    expect(transport.pending())
      .toEqual([]);
  });

  test("a text body stays text; a string answer is text; no answer body is empty", async () => {
    const transport = memoryTransport();
    const first = transport("/a", { method: "PUT", body: "plain" });
    const second = transport("/b", {});
    const [a, b] = transport.pending();
    expect(a?.request.body)
      .toBe("plain");
    expect(b?.request)
      .toEqual(new HttpRequest("GET", "/b"));
    a?.respond("hello");
    b?.respond();
    expect(await (await first).text())
      .toBe("hello");
    expect(await (await second).text())
      .toBe("");
  });

  test("a body fetch takes, such as bytes, is answered as it is", async () => {
    const transport = memoryTransport();
    const sent = transport("/image", {});
    transport.pending()[0]?.respond(new Uint8Array([0, 255]), { headers: { "content-type": "image/png" } });
    const response = await sent;
    expect(response.headers.get("content-type"))
      .toBe("image/png");
    expect([...new Uint8Array(await response.arrayBuffer())])
      .toEqual([0, 255]);
  });

  test("fail rejects the call, as the network does", async () => {
    const transport = memoryTransport();
    const sent = transport("/a", {});
    transport.pending()[0]?.fail(new TypeError("offline"));
    await expect(sent)
      .rejects
      .toThrow("offline");
  });

  test("an aborted call rejects, is cancelled, and is no longer pending", async () => {
    const transport = memoryTransport();
    const controller = new AbortController();
    const sent = transport("/a", { signal: controller.signal });
    const [request] = transport.pending();
    controller.abort(new Error("stop"));
    await expect(sent)
      .rejects
      .toThrow("stop");
    expect(request?.cancelled)
      .toBe(true);
    expect(transport.pending())
      .toEqual([]);
  });

  test("a call whose signal is already aborted rejects at once", async () => {
    const transport = memoryTransport();
    const sent = transport("/a", { signal: AbortSignal.abort(new Error("early")) });
    await expect(sent)
      .rejects
      .toThrow("early");
    expect(transport.pending())
      .toEqual([]);
  });

  test("a request is answered once", () => {
    const transport = memoryTransport();
    void transport("/a", { method: "GET" });
    const [request] = transport.pending();
    request?.respond();
    expect(() => request?.respond())
      .toThrow("GET /a was already answered, failed or cancelled");
  });

  test("the backend's non-2xx mapping runs over the in-memory transport", async () => {
    const { backend: b, transport } = backendOf(memoryTransport());
    const outcome = new Promise((resolve) => {
      run(b.handle(new HttpRequest("GET", "/x")), { error: resolve });
    });
    transport.pending()[0]?.respond(undefined, { status: 404 });
    expect(await outcome)
      .toBeInstanceOf(HttpError);
  });
});
