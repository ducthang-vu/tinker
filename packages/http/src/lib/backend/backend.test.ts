import { describe, expect, test } from "vitest";
import { Injector, runInInjectionContext, TIMER_SCHEDULER } from "@tinker/core";
import { run as runTask, TimeoutError, type Task } from "@tinker/functional";
import { virtualTimers } from "@tinker/functional/testing";
import { HTTP_TRANSPORT, FetchHttpBackend, HttpError, type HttpTransport } from "./backend.ts";
import { HttpRequest } from "./request.ts";

/** A fetch that answers with `response` and records each call. */
function fakeFetch(response: () => Response | Promise<Response>) {
  const calls: { url: string; init: RequestInit }[] = [];
  const fetch: HttpTransport = async (url, init) => {
    calls.push({ url, init });
    return response();
  };
  return { calls, fetch };
}

/** A FetchHttpBackend with `fetch` provided under HTTP_TRANSPORT. */
function backendWith(fetch: HttpTransport): FetchHttpBackend {
  const { injector } = Injector.create({
    providers: [FetchHttpBackend, { provide: HTTP_TRANSPORT, useValue: fetch }] as never,
  });
  return runInInjectionContext(injector, () => new FetchHttpBackend());
}

function run<T, E>(task: Task<T, E>): Promise<T> {
  return new Promise((ok, error) => {
    runTask(task, { next: ok, error });
  });
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

describe("FetchHttpBackend responses", () => {
  test("a JSON response is parsed, with its status and headers", async () => {
    const { fetch } = fakeFetch(() => json({ id: 1 }));
    const response = await run(backendWith(fetch)
      .handle(new HttpRequest("GET", "/x")));
    expect(response.status)
      .toBe(200);
    expect(response.body)
      .toEqual({ id: 1 });
    expect(response.headers["content-type"])
      .toBe("application/json");
  });

  test("a text response is its text, and an empty one is undefined", async () => {
    const text = fakeFetch(() => new Response("hello", { status: 200 }));
    expect((await run(backendWith(text.fetch)
      .handle(new HttpRequest("GET", "/t")))).body)
      .toBe("hello");
    const empty = fakeFetch(() => new Response("", { status: 200 }));
    expect((await run(backendWith(empty.fetch)
      .handle(new HttpRequest("GET", "/e")))).body)
      .toBeUndefined();
  });

  test("a status that is not 2xx fails with an HttpError carrying the response", async () => {
    const { fetch } = fakeFetch(() => json({ error: "gone" }, 404));
    const error = await run(backendWith(fetch)
      .handle(new HttpRequest("GET", "/g")))
      .then(() => undefined, (failure: unknown) => failure);
    expect(error)
      .toBeInstanceOf(HttpError);
    expect((error as HttpError).response.status)
      .toBe(404);
    expect((error as HttpError).response.body)
      .toEqual({ error: "gone" });
    expect((error as HttpError).message)
      .toBe("GET /g: HTTP 404");
    expect((error as HttpError).request.url)
      .toBe("/g");
  });

  test("a network failure fails with an Error", async () => {
    const { fetch } = fakeFetch(() => Promise.reject(new Error("offline")));
    await expect(run(backendWith(fetch)
      .handle(new HttpRequest("GET", "/n"))))
      .rejects.toThrow("offline");
  });
});

describe("FetchHttpBackend bodies and headers", () => {
  test("a content type the author gives for an object body is kept, whatever its case", async () => {
    const { calls, fetch } = fakeFetch(() => json({}));
    await run(backendWith(fetch)
      .handle(new HttpRequest("POST", "/k", {
        headers: { "CONTENT-TYPE": "application/x-custom" },
        body: { a: 1 },
      })));
    expect(calls[0]!.init.headers)
      .toEqual({ "CONTENT-TYPE": "application/x-custom" });
  });

  test("a body without a content type is read as text", async () => {
    const bytes = fakeFetch(() => new Response(new Uint8Array([104, 105]), { status: 200 }));
    expect((await run(backendWith(bytes.fetch)
      .handle(new HttpRequest("GET", "/b")))).body)
      .toBe("hi");
  });
});

describe("FetchHttpBackend requests", () => {
  test("an object body is sent as JSON, with the JSON content type", async () => {
    const { calls, fetch } = fakeFetch(() => json({}));
    const request = new HttpRequest("POST", "/p", { body: { a: 1 } });
    await run(backendWith(fetch)
      .handle(request));
    expect(calls[0]!.init.body)
      .toBe(JSON.stringify({ a: 1 }));
    expect(calls[0]!.init.headers)
      .toEqual({ "content-type": "application/json" });
  });

  test("a content type the author gives is kept, and a string body is sent as it is", async () => {
    const { calls, fetch } = fakeFetch(() => json({}));
    await run(backendWith(fetch)
      .handle(new HttpRequest("PUT", "/s", {
        headers: { "Content-Type": "text/plain" },
        body: "raw",
      })));
    expect(calls[0]!.init.body)
      .toBe("raw");
    expect(calls[0]!.init.headers)
      .toEqual({ "Content-Type": "text/plain" });
  });

  test("the verb is sent as given, and a request without a body has none", async () => {
    const { calls, fetch } = fakeFetch(() => json({}));
    await run(backendWith(fetch)
      .handle(new HttpRequest("PROPFIND", "/v")));
    expect(calls[0]!.init.method)
      .toBe("PROPFIND");
    expect(calls[0]!.init.body)
      .toBeUndefined();
  });

  test("cancelling the task aborts the request", () => {
    const { calls, fetch } = fakeFetch(() => new Promise<Response>(() => {}));
    const cancel = runTask(backendWith(fetch)
      .handle(new HttpRequest("GET", "/c")), {});
    cancel();
    expect(calls[0]!.init.signal?.aborted)
      .toBe(true);
  });
});

describe("FetchHttpBackend error bodies", () => {
  test("a response that is not 2xx with a body that is not valid JSON keeps its text in the HttpError", async () => {
    const { fetch } = fakeFetch(() =>
      new Response("<h1>Bad gateway</h1>", { status: 502, headers: { "content-type": "application/json" } }));
    const error = await run(backendWith(fetch)
      .handle(new HttpRequest("GET", "/down")))
      .catch((failure: unknown) => failure);
    expect(error)
      .toBeInstanceOf(HttpError);
    expect((error as HttpError).response)
      .toMatchObject({ status: 502, body: "<h1>Bad gateway</h1>" });
  });

  test("a 2xx response that says it is JSON and is not fails with an error naming the request", async () => {
    const { fetch } = fakeFetch(() =>
      new Response("{oops", { status: 200, headers: { "content-type": "application/json" } }));
    const error = await run(backendWith(fetch)
      .handle(new HttpRequest("GET", "/broken")))
      .catch((failure: unknown) => failure);
    expect(error)
      .toBeInstanceOf(Error);
    expect((error as Error).message)
      .toBe("The body of GET /broken is not valid JSON");
    expect((error as Error).cause)
      .toBeInstanceOf(SyntaxError);
  });
});

describe("FetchHttpBackend request bodies that fetch takes as they are", () => {
  const form = new FormData();
  form.append("file", new Blob(["x"]), "a.txt");
  const bodies: [string, unknown][] = [
    ["FormData", form],
    ["URLSearchParams", new URLSearchParams({ q: "milk" })],
    ["an ArrayBuffer", new ArrayBuffer(2)],
    ["a typed array", new Uint8Array([1, 2])],
    ["a ReadableStream", new ReadableStream()],
    ["a Blob", new Blob(["x"])],
  ];

  test.each(bodies)("%s is sent as it is, with no JSON content type", async (_name, body) => {
    const { calls, fetch } = fakeFetch(() => json({}));
    await run(backendWith(fetch)
      .handle(new HttpRequest("POST", "/upload", { body })));
    expect(calls[0]!.init.body)
      .toBe(body);
    expect(calls[0]!.init.headers)
      .toEqual({});
  });
});

describe("FetchHttpBackend response types", () => {
  test("auto parses any +json type, whatever its parameters and case", async () => {
    const problem = fakeFetch(() =>
      new Response("{\"title\":\"gone\"}", { status: 200, headers: { "content-type": "Application/Problem+JSON; charset=utf-8" } }));
    expect((await run(backendWith(problem.fetch)
      .handle(new HttpRequest("GET", "/p")))).body)
      .toEqual({ title: "gone" });
  });

  test("auto keeps a type that only contains json as text", async () => {
    const jsonp = fakeFetch(() =>
      new Response("cb({})", { status: 200, headers: { "content-type": "application/jsonp" } }));
    expect((await run(backendWith(jsonp.fetch)
      .handle(new HttpRequest("GET", "/j")))).body)
      .toBe("cb({})");
  });

  test("text gives the text of a JSON body, and an empty string for an empty one", async () => {
    const body = fakeFetch(() => json({ id: 1 }));
    expect((await run(backendWith(body.fetch)
      .handle(new HttpRequest("GET", "/t", { responseType: "text" })))).body)
      .toBe("{\"id\":1}");
    const empty = fakeFetch(() => new Response("", { status: 200 }));
    expect((await run(backendWith(empty.fetch)
      .handle(new HttpRequest("GET", "/e", { responseType: "text" })))).body)
      .toBe("");
  });

  test("blob and arrayBuffer give the bytes as they are", async () => {
    const bytes = () => new Response(new Uint8Array([0, 255, 128]), { status: 200, headers: { "content-type": "image/png" } });
    const blob = (await run(backendWith(fakeFetch(bytes).fetch)
      .handle(new HttpRequest("GET", "/b", { responseType: "blob" })))).body as Blob;
    expect([...new Uint8Array(await blob.arrayBuffer())])
      .toEqual([0, 255, 128]);
    const buffer = (await run(backendWith(fakeFetch(bytes).fetch)
      .handle(new HttpRequest("GET", "/a", { responseType: "arrayBuffer" })))).body as ArrayBuffer;
    expect([...new Uint8Array(buffer)])
      .toEqual([0, 255, 128]);
  });
});

describe("FetchHttpBackend params and fetch options", () => {
  test("the transport is sent the URL with its params", async () => {
    const { calls, fetch } = fakeFetch(() => json({}));
    await run(backendWith(fetch)
      .handle(new HttpRequest("GET", "/todos", { params: { page: 2, tag: ["a", "b"] } })));
    expect(calls[0]!.url)
      .toBe("/todos?page=2&tag=a&tag=b");
  });

  test("the fetch options go to fetch, under the verb, headers and body the backend sets", async () => {
    const { calls, fetch } = fakeFetch(() => json({}));
    await run(backendWith(fetch)
      .handle(new HttpRequest("POST", "/a", {
        body: "x",
        fetchOptions: { credentials: "include", cache: "no-store", keepalive: true },
      })));
    expect(calls[0]!.init)
      .toMatchObject({ method: "POST", body: "x", credentials: "include", cache: "no-store", keepalive: true });
    expect(calls[0]!.init.signal)
      .toBeInstanceOf(AbortSignal);
  });

  test("an HttpError names the URL with its params", async () => {
    const { fetch } = fakeFetch(() => json({}, 404));
    const error = await run(backendWith(fetch)
      .handle(new HttpRequest("GET", "/todos", { params: { page: 9 } })))
      .catch((failure: unknown) => failure);
    expect((error as HttpError).message)
      .toBe("GET /todos?page=9: HTTP 404");
  });
});

/** A transport that answers after `delay` ms, or never; it rejects a call whose signal aborts. */
function slowTransport(delay?: number) {
  const signals: AbortSignal[] = [];
  const transport: HttpTransport = (_url, init) =>
    new Promise((resolve, reject) => {
      const signal = init.signal as AbortSignal;
      signals.push(signal);
      signal.addEventListener("abort", () => reject(signal.reason));
      if (delay !== undefined) {
        setTimeout(() => resolve(new Response("done")), delay);
      }
    });
  return { signals, transport };
}

describe("the timeout of a request", () => {
  test("past it, the request is aborted and fails with a TimeoutError", async () => {
    const { signals, transport } = slowTransport();
    const failure = await run(backendWith(transport)
      .handle(new HttpRequest("GET", "/slow", { timeout: 20 })))
      .catch((error: unknown) => error);
    expect(failure)
      .toBeInstanceOf(TimeoutError);
    expect(failure)
      .toMatchObject({ milliseconds: 20 });
    expect(signals[0]?.aborted)
      .toBe(true);
  });

  test("a body that stops arriving times out too", async () => {
    const stalled: HttpTransport = async () =>
      new Response(new ReadableStream({
        start: (controller) => controller.enqueue(new Uint8Array([104])),
      }));
    await expect(run(backendWith(stalled)
      .handle(new HttpRequest("GET", "/stalled", { timeout: 20, responseType: "text" }))))
      .rejects
      .toBeInstanceOf(TimeoutError);
  });

  test("a stream response is due within it: its body is read after, and may take longer", async () => {
    const stalled: HttpTransport = async () =>
      new Response(new ReadableStream({
        start: (controller) => {
          setTimeout(() => controller.enqueue(new Uint8Array([104])), 50);
        },
      }), { status: 200 });
    const head = await run(backendWith(stalled)
      .handle(new HttpRequest("GET", "/stream", { timeout: 20, responseType: "stream" })));
    expect(head.status)
      .toBe(200);
    expect(head.body)
      .toBeInstanceOf(ReadableStream);
  });

  test("it waits with the injector's TIMER_SCHEDULER, so a test can move the clock", () => {
    const timers = virtualTimers();
    const { signals, transport } = slowTransport();
    const { injector } = Injector.create({
      providers: [
        FetchHttpBackend,
        { provide: HTTP_TRANSPORT, useValue: transport },
        { provide: TIMER_SCHEDULER, useValue: timers },
      ] as never,
    });
    const backend = runInInjectionContext(injector, () => new FetchHttpBackend());
    const failures: unknown[] = [];
    runTask(backend.handle(new HttpRequest("GET", "/slow", { timeout: 60_000 })), {
      error: (error) => failures.push(error),
    });
    timers.advanceBy(59_999);
    expect(failures)
      .toEqual([]);
    timers.advanceBy(1);
    expect(failures)
      .toEqual([new TimeoutError(60_000)]);
    expect(signals[0]?.aborted)
      .toBe(true);
  });

  test("a response within it is the outcome; without one, there is no limit", async () => {
    const backend = backendWith(slowTransport(10).transport);
    expect((await run(backend.handle(new HttpRequest("GET", "/quick", { timeout: 1000 })))).body)
      .toBe("done");
    expect((await run(backend.handle(new HttpRequest("GET", "/quick")))).body)
      .toBe("done");
  });
});
