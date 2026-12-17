import { describe, expect, test } from "vitest";
import { Injector, provide, runInInjectionContext, signal, type Provider } from "@tinker/core";
import { Left, Right, type Either } from "@tinker/functional";
import { tick } from "../../../../core/src/view/internal/test-support.ts";
import {
  FetchHttpBackend,
  HTTP_BACKEND,
  HTTP_TRANSPORT,
  type HttpTransport,
} from "../backend/backend.ts";
import { HttpContext, HttpContextToken } from "../backend/context.ts";
import { HTTP_INTERCEPTORS, type HttpInterceptor } from "../backend/interceptors.ts";
import { httpResource, type HttpResourceSource } from "./resource.ts";

/** A transport that answers each call with `respond(url)`, and records the URLs and inits. */
function transportWith(respond: (url: string) => Response) {
  const urls: string[] = [];
  const inits: RequestInit[] = [];
  const transport: HttpTransport = async (url, init) => {
    urls.push(url);
    inits.push(init);
    return respond(url);
  };
  return { urls, inits, transport };
}

/** Create the resources in the context of the backend, with `transport` and `interceptors`. */
function inBackend<T>(
  transport: HttpTransport,
  create: () => T,
  interceptors: readonly HttpInterceptor[] = [],
): T {
  const providers: Provider[] = [
    provide(HTTP_BACKEND, { useClass: FetchHttpBackend }),
    provide(HTTP_TRANSPORT, { useValue: transport }),
    ...interceptors.map((interceptor) => provide(HTTP_INTERCEPTORS, { useValue: interceptor })),
  ];
  const { injector } = Injector.create({ providers });
  return runInInjectionContext(injector, create);
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

describe("httpResource", () => {
  test("loads the body of the request", async () => {
    const { transport } = transportWith(() => json({ name: "Ada" }));
    const user = inBackend(transport, () =>
      httpResource("/user", { default: { name: "" } }));
    await tick();
    expect(user.value())
      .toEqual({ name: "Ada" });
    expect(user.state())
      .toBe("fetched");
  });

  test("a signal the request reads sends it again", async () => {
    const { urls, transport } = transportWith((url) => json({ url }));
    const id = signal(1);
    const user = inBackend(transport, () =>
      httpResource(() => `/users/${id()}`, { default: {} }));
    await tick();
    id.set(2);
    await tick();
    expect(urls)
      .toEqual(["/users/1", "/users/2"]);
    expect(user.value())
      .toEqual({ url: "/users/2" });
  });

  test("a status that is not 2xx is the error, and the last success stays", async () => {
    const answers = [json({ ok: true }), json({ error: "gone" }, 404)];
    const { transport } = transportWith(() => answers.shift()!);
    const id = signal(1);
    const res = inBackend(transport, () =>
      httpResource(() => `/x/${id()}`, { default: {} }));
    await tick();
    id.set(2);
    await tick();
    expect(res.state())
      .toBe("failed");
    expect(res.error()?.message)
      .toBe("GET /x/2: HTTP 404");
    expect(res.value())
      .toEqual({ ok: true });
  });

  test("a lazy resource sends nothing until it is reloaded", async () => {
    const { urls, transport } = transportWith(() => json({}));
    const res = inBackend(transport, () =>
      httpResource("/later", { default: {}, lazy: true }));
    await tick();
    expect(urls)
      .toEqual([]);
    expect(res.state())
      .toBe("idle");
    res.reload();
    await tick();
    expect(urls)
      .toEqual(["/later"]);
  });
});

describe("the request of an httpResource", () => {
  test("a URL is sent as a GET, with the headers of the options", async () => {
    const { inits, transport } = transportWith(() => json({}));
    inBackend(transport, () =>
      httpResource("/user", { default: {}, headers: { accept: "application/json" } }));
    await tick();
    expect(inits[0])
      .toMatchObject({ method: "GET", headers: { accept: "application/json" } });
  });

  test("a QUERY sends its body, and its headers win over the options'", async () => {
    const { urls, inits, transport } = transportWith(() => json([]));
    const term = signal("milk");
    inBackend(transport, () =>
      httpResource(
        () => ({ method: "QUERY", url: "/todos", headers: { "x-a": "request" }, body: { term: term() } }),
        { default: [], headers: { "x-a": "options", "x-b": "options" } },
      ));
    await tick();
    expect(urls)
      .toEqual(["/todos"]);
    expect(inits[0])
      .toMatchObject({
        method: "QUERY",
        headers: { "x-a": "request", "x-b": "options", "content-type": "application/json" },
        body: JSON.stringify({ term: "milk" }),
      });
  });

  test("a POST that reads sends its body, and its value is the response", async () => {
    const { urls, inits, transport } = transportWith(() => json({ data: { todos: [] } }));
    const query = signal("{ todos { id } }");
    const todos = inBackend(transport, () =>
      httpResource(() => ({ method: "POST", url: "/graphql", body: { query: query() } }), {
        default: {},
      }));
    await tick();
    expect(urls)
      .toEqual(["/graphql"]);
    expect(inits[0])
      .toMatchObject({ method: "POST", body: JSON.stringify({ query: "{ todos { id } }" }) });
    expect(todos.value())
      .toEqual({ data: { todos: [] } });
  });

  test("a GET request carries headers that depend on signals", async () => {
    const { inits, transport } = transportWith(() => json({}));
    const lang = signal("en");
    inBackend(transport, () =>
      httpResource(() => ({ method: "GET", url: "/page", headers: { "accept-language": lang() } }), {
        default: {},
      }));
    await tick();
    lang.set("fr");
    await tick();
    expect(inits.map((init) => (init.headers as Record<string, string>)["accept-language"]))
      .toEqual(["en", "fr"]);
  });
});

test("a resource takes a request with any verb", () => {
  const sources: HttpResourceSource[] = [
    () => ({ method: "POST", url: "/graphql", body: { query: "{ todos { id } }" } }),
    () => ({ method: "HEAD", url: "/todos" }),
  ];
  expect(sources)
    .toHaveLength(2);
});

describe("httpResource that skips its request", () => {
  test("a request that is undefined sends nothing, and the state is idle", async () => {
    const { urls, transport } = transportWith(() => json({}));
    const res = inBackend(transport, () =>
      httpResource(() => undefined, { default: { name: "" } }));
    await tick();
    expect(urls)
      .toEqual([]);
    expect(res.state())
      .toBe("idle");
    expect(res.value())
      .toEqual({ name: "" });
  });

  test("a signal that makes the request undefined stops the sending, and keeps the value", async () => {
    const { urls, transport } = transportWith((url) => json({ url }));
    const id = signal<number | undefined>(1);
    const res = inBackend(transport, () =>
      httpResource(() => (id() === undefined ? undefined : `/users/${id()}`), { default: {} }));
    await tick();
    id.set(undefined);
    await tick();
    expect(urls)
      .toEqual(["/users/1"]);
    expect(res.state())
      .toBe("idle");
    expect(res.value())
      .toEqual({ url: "/users/1" });
  });
});

describe("the context of an httpResource", () => {
  const TAG = new HttpContextToken("TAG", () => "none");

  /** An interceptor that records the TAG of each request. */
  function recorder() {
    const tags: string[] = [];
    const record: HttpInterceptor = (request, next) => {
      tags.push(request.context.get(TAG));
      return next(request);
    };
    return { tags, record };
  }

  test("the context of the options reaches the interceptors", async () => {
    const { transport } = transportWith(() => json({}));
    const { tags, record } = recorder();
    inBackend(transport, () =>
      httpResource("/a", { default: {}, context: new HttpContext()
        .set(TAG, "options") }), [record]);
    await tick();
    expect(tags)
      .toEqual(["options"]);
  });

  test("a request's own context wins over the options'", async () => {
    const { transport } = transportWith(() => json({}));
    const { tags, record } = recorder();
    inBackend(transport, () =>
      httpResource(
        () => ({ method: "GET", url: "/a", context: new HttpContext()
          .set(TAG, "request") }),
        { default: {}, context: new HttpContext()
          .set(TAG, "options") },
      ), [record]);
    await tick();
    expect(tags)
      .toEqual(["request"]);
  });

  test("with no context, the interceptors get an empty one", async () => {
    const { transport } = transportWith(() => json({}));
    const { tags, record } = recorder();
    inBackend(transport, () => httpResource("/a", { default: {} }), [record]);
    await tick();
    expect(tags)
      .toEqual(["none"]);
  });
});

describe("the response type of an httpResource", () => {
  test("the response type of the options reads every body", async () => {
    const { transport } = transportWith(() => json({ id: 1 }));
    const res = inBackend(transport, () =>
      httpResource<string>("/raw", { default: "", responseType: "text" }));
    await tick();
    expect(res.value())
      .toBe("{\"id\":1}");
  });
});

describe("the params and fetch options of an httpResource", () => {
  test("the params of the options go with every request, and a request's own win", async () => {
    const { urls, inits, transport } = transportWith(() => json([]));
    const page = signal(1);
    inBackend(transport, () =>
      httpResource(
        () => ({ method: "GET", url: "/todos", params: { page: page(), size: 10 } }),
        { default: [], params: { size: 50, sort: "asc" }, fetchOptions: { credentials: "include" } },
      ));
    await tick();
    page.set(2);
    await tick();
    expect(urls)
      .toEqual(["/todos?size=10&sort=asc&page=1", "/todos?size=10&sort=asc&page=2"]);
    expect(inits[0])
      .toMatchObject({ credentials: "include" });
  });

  test("a URL source gets the params of the options", async () => {
    const { urls, transport } = transportWith(() => json([]));
    inBackend(transport, () => httpResource("/todos", { default: [], params: { done: true } }));
    await tick();
    expect(urls)
      .toEqual(["/todos?done=true"]);
  });
});

describe("the parse option of httpResource", () => {
  /** A user, or why the body is not one. */
  const user = (body: unknown): Either<{ name: string }, Error> =>
    typeof body === "object" && body !== null && "name" in body && typeof body.name === "string"
      ? Right.of({ name: body.name })
      : Left.of(new Error("expected a user"));

  test("a body parse accepts is the value, as parse gives it", async () => {
    const { transport } = transportWith(() => json({ name: "Ada", extra: true }));
    const read = inBackend(transport, () => httpResource("/user", { default: { name: "" }, parse: user }));
    await tick();
    expect(read.value())
      .toEqual({ name: "Ada" });
  });

  test("a body parse refuses is the error, and the value stays", async () => {
    const { transport } = transportWith(() => json({ id: 1 }));
    const read = inBackend(transport, () => httpResource("/user", { default: { name: "" }, parse: user }));
    await tick();
    expect(read.state())
      .toBe("failed");
    expect(read.error()?.message)
      .toBe("The body of GET /user is not valid: expected a user");
    expect(read.value())
      .toEqual({ name: "" });
  });
});

describe("the timeout option of httpResource", () => {
  test("goes with every request, and a request's own timeout wins over it", async () => {
    const timeouts: (number | undefined)[] = [];
    const look: HttpInterceptor = (request, next) => {
      timeouts.push(request.timeout);
      return next(request);
    };
    const { transport } = transportWith(() => json([]));
    const id = signal(1);
    inBackend(
      transport,
      () => httpResource(
        () => (id() === 1 ? "/a" : { method: "GET", url: "/b", timeout: 50 }),
        { default: [], timeout: 1000 },
      ),
      [look],
    );
    await tick();
    id.set(2);
    await tick();
    expect(timeouts)
      .toEqual([1000, 50]);
  });
});

/** A body of `chunks`, written as they are read, and closed (or failed) after them. */
function chunked(chunks: readonly string[], failure?: Error): Response {
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start: (controller) => {
      for (const chunk of chunks) {
        controller.enqueue(encoder.encode(chunk));
      }
      if (failure) {
        controller.error(failure);
      } else {
        controller.close();
      }
    },
  });
  return new Response(body, { status: 200 });
}

describe("httpResource with responseType stream", () => {
  test("each chunk of the body is the value, as bytes, and the state ends fetched", async () => {
    const { urls, transport } = transportWith(() => chunked(["one ", "two"]));
    const events = inBackend(transport, () =>
      httpResource("/events", { default: new Uint8Array(0), responseType: "stream" }));
    expect(events.state())
      .toBe("loading");
    await tick();
    expect(urls)
      .toEqual(["/events"]);
    expect(events.state())
      .toBe("fetched");
    expect(new TextDecoder()
      .decode(events.value()))
      .toBe("two");
  });

  test("a body with no chunks gives the default value", async () => {
    const { transport } = transportWith(() => new Response(null, { status: 204 }));
    const events = inBackend(transport, () =>
      httpResource("/events", { default: new Uint8Array([7]), responseType: "stream" }));
    await tick();
    expect(events.state())
      .toBe("fetched");
    expect(events.value())
      .toEqual(new Uint8Array([7]));
  });

  test("a status that is not 2xx fails the resource", async () => {
    const { transport } = transportWith(() => new Response("gone", { status: 404 }));
    const events = inBackend(transport, () =>
      httpResource("/events", { default: new Uint8Array(0), responseType: "stream" }));
    await tick();
    expect(events.state())
      .toBe("failed");
    expect(events.error())
      .toMatchObject({ name: "HttpError" });
  });

  test("a function that returns a new URL sends the stream again, and cancels the one before", async () => {
    const id = signal(1);
    const cancelled: string[] = [];
    const { urls, transport } = transportWith((url) => {
      if (url.endsWith("1")) {
        return new Response(new ReadableStream<Uint8Array>({
          pull: () => undefined,
          cancel: () => {
            cancelled.push(url);
          },
        }, { highWaterMark: 0 }), { status: 200 });
      }
      return chunked(["fresh"]);
    });
    const events = inBackend(transport, () =>
      httpResource(() => `/events/${id()}`, { default: new Uint8Array(0), responseType: "stream" }));
    await tick();
    id.set(2);
    await tick();
    expect(urls)
      .toEqual(["/events/1", "/events/2"]);
    expect(new TextDecoder()
      .decode(events.value()))
      .toBe("fresh");
    expect(cancelled)
      .toEqual(["/events/1"]);
  });
});
