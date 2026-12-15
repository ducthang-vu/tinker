import { describe, expect, expectTypeOf, test } from "vitest";
import { inject, Injector, provide, runInInjectionContext, type Provider, type Task } from "@tinker/core";
import { type Cancel, Left, Right, run, Stream, toPromise, type Either } from "@tinker/functional";
import { HTTP_TRANSPORT, HttpError, type HttpTransport } from "../backend/backend.ts";
import { HttpContext, HttpContextToken } from "../backend/context.ts";
import { HTTP_INTERCEPTORS, type HttpInterceptor } from "../backend/interceptors.ts";
import type { HttpResponse, HttpResponseType } from "../backend/request.ts";
import { HTTP_PROVIDERS } from "../providers.ts";
import { HttpClient } from "./client.ts";

/** What the transport got: the URL and what fetch takes. */
interface Sent {
  readonly url: string;
  readonly init: RequestInit;
}

/** A transport that answers each call with `respond`, and records the calls. */
function transportWith(respond: () => Response) {
  const sent: Sent[] = [];
  const transport: HttpTransport = async (url, init) => {
    sent.push({ url, init });
    return respond();
  };
  return { sent, transport };
}

/** The client of an injector with HTTP_PROVIDERS over `transport`, and `extra` before them. */
function clientOver(transport: HttpTransport, ...extra: Provider[]): HttpClient {
  const { injector } = Injector.create({
    providers: [provide(HTTP_TRANSPORT, { useValue: transport }), ...extra, ...HTTP_PROVIDERS],
  });
  return runInInjectionContext(injector, () => inject(HttpClient));
}

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });

/** A todo, or why the body is not one. */
const todo = (body: unknown): Either<{ title: string }, Error> =>
  typeof body === "object" && body !== null && "title" in body && typeof body.title === "string"
    ? Right.of({ title: body.title })
    : Left.of(new Error("expected a todo"));

describe("HttpClient", () => {
  test("get sends a GET with its params and headers, and gives the body", async () => {
    const { sent, transport } = transportWith(() => json([{ title: "Milk" }]));
    const http = clientOver(transport);
    const todos = await toPromise(http.get<{ title: string }[]>("/todos", {
      params: { page: 2 },
      headers: { "x-team": "core" },
    }));
    expect(todos)
      .toEqual([{ title: "Milk" }]);
    expect(sent[0]?.url)
      .toBe("/todos?page=2");
    expect(sent[0]?.init)
      .toMatchObject({ method: "GET", headers: { "x-team": "core" } });
    expect(sent[0]?.init.body)
      .toBeUndefined();
  });

  test("each verb that takes a body sends it as JSON", async () => {
    const { sent, transport } = transportWith(() => json({}));
    const http = clientOver(transport);
    await toPromise(http.post("/a", { n: 1 }));
    await toPromise(http.put("/b", { n: 2 }));
    await toPromise(http.patch("/c", { n: 3 }));
    await toPromise(http.query("/d", { n: 4 }));
    expect(sent.map(({ url, init }) => [init.method, url, init.body]))
      .toEqual([
        ["POST", "/a", "{\"n\":1}"],
        ["PUT", "/b", "{\"n\":2}"],
        ["PATCH", "/c", "{\"n\":3}"],
        ["QUERY", "/d", "{\"n\":4}"],
      ]);
  });

  test("delete sends no body; request sends any verb, with a body", async () => {
    const { sent, transport } = transportWith(() => new Response(null, { status: 204 }));
    const http = clientOver(transport);
    expect(await toPromise(http.delete("/todos/1")))
      .toBeUndefined();
    await toPromise(http.request("DELETE", "/todos", { body: [1, 2] }));
    expect(sent.map(({ init }) => [init.method, init.body]))
      .toEqual([["DELETE", undefined], ["DELETE", "[1,2]"]]);
  });

  test("observe: response gives the status and headers too, for every verb", async () => {
    const { transport } = transportWith(() => json({ title: "Milk" }, 201, { location: "/todos/7" }));
    const http = clientOver(transport);
    const calls = [
      http.request("POST", "/todos", { observe: "response" }),
      http.get("/todos", { observe: "response" }),
      http.delete("/todos", { observe: "response" }),
      http.query("/todos", {}, { observe: "response" }),
      http.post("/todos", {}, { observe: "response", parse: todo }),
      http.put("/todos", {}, { observe: "response" }),
      http.patch("/todos", {}, { observe: "response" }),
    ];
    const responses = await Promise.all(calls.map((call) => toPromise(call)));
    expect(responses.map((response) => [response.status, response.headers.location, response.body]))
      .toEqual(Array.from({ length: 7 }, () => [201, "/todos/7", { title: "Milk" }]));
  });

  test("parse checks the body: the value is what it gives, a refusal fails the call", async () => {
    const { transport } = transportWith(() => json({ title: "Milk", extra: true }));
    const http = clientOver(transport);
    expect(await toPromise(http.get("/todos/1", { parse: todo })))
      .toEqual({ title: "Milk" });
    await expect(toPromise(http.get("/todos/1", { parse: () => Left.of(new Error("no")) })))
      .rejects
      .toThrow("The body of GET /todos/1 is not valid: no");
  });

  test("a status that is not 2xx is an HttpError, and parse does not run", async () => {
    const { transport } = transportWith(() => json({ message: "gone" }, 404));
    const http = clientOver(transport);
    await expect(toPromise(http.get("/todos/1", { parse: todo })))
      .rejects
      .toBeInstanceOf(HttpError);
  });

  test("the requests go through the interceptors, with their context", async () => {
    const TAG = new HttpContextToken("TAG", () => "none");
    const tagged: string[] = [];
    const record: HttpInterceptor = (request, next) => {
      tagged.push(request.context.get(TAG));
      return next(request);
    };
    const { transport } = transportWith(() => json({}));
    const http = clientOver(transport, provide(HTTP_INTERCEPTORS, { useValue: record }));
    await toPromise(http.get("/a", { context: new HttpContext()
      .set(TAG, "mine") }));
    await toPromise(http.post("/b", {}));
    expect(tagged)
      .toEqual(["mine", "none"]);
  });

  test("the timeout option reaches the request", async () => {
    const timeouts: (number | undefined)[] = [];
    const look: HttpInterceptor = (request, next) => {
      timeouts.push(request.timeout);
      return next(request);
    };
    const { transport } = transportWith(() => json({}));
    const http = clientOver(transport, provide(HTTP_INTERCEPTORS, { useValue: look }));
    await toPromise(http.post("/a", {}, { timeout: 3000 }));
    await toPromise(http.get("/b"));
    expect(timeouts)
      .toEqual([3000, undefined]);
  });

  test("nothing is sent until the task runs, and cancelling it aborts the request", () => {
    const signals: AbortSignal[] = [];
    const transport: HttpTransport = (_url, init) => {
      signals.push(init.signal as AbortSignal);
      return new Promise(() => undefined);
    };
    const http = clientOver(transport);
    const call = http.get("/slow");
    expect(signals)
      .toEqual([]);
    const cancel = run(call, {});
    cancel();
    expect(signals[0]?.aborted)
      .toBe(true);
  });
});

test("the type of a call: the body's comes from parse, and observe picks the body or the response", () => {
  const http = clientOver(transportWith(() => json({})).transport);
  expectTypeOf(http.get("/todos/1", { parse: todo }))
    .toEqualTypeOf<Task<{ title: string }, HttpError | Error>>();
  expectTypeOf(http.post("/todos", {}, { parse: todo, observe: "response" }))
    .toEqualTypeOf<Task<HttpResponse<{ title: string }>, HttpError | Error>>();
  expectTypeOf(http.delete("/todos/1"))
    .toEqualTypeOf<Task<unknown, HttpError | Error>>();
  // @ts-expect-error A DELETE takes no body argument: request("DELETE", url, { body }) sends one.
  void http.delete("/todos", [1, 2]);
});

/** A body of `chunks`, delivered as they are written, and then closed (or failed, with `error`). */
function bodyOf(chunks: readonly string[], error?: Error): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    start: (controller) => {
      for (const chunk of chunks) {
        controller.enqueue(encoder.encode(chunk));
      }
      if (error) {
        controller.error(error);
      } else {
        controller.close();
      }
    },
  });
}

/** The items of a stream as they arrive, and its end (or the failure that ended it). */
function collect<T, R, E>(stream: Stream<T, R, E>): Promise<{ items: T[]; end: R | E }> {
  return new Promise((resolve, reject) => {
    const items: T[] = [];
    run(stream, {
      next: (item) => items.push(item),
      ok: (end) => resolve({ items, end }),
      error: (error) => reject(error),
    });
  });
}

/** The text of the chunks of a streamed body, decoded. */
const textOf = (items: readonly Uint8Array[]) => items.map((item) => new TextDecoder()
  .decode(item));

describe("HttpClient streamed responses", () => {
  test("responseType stream gives the chunks of the body, then the status and headers", async () => {
    const { sent, transport } = transportWith(() => new Response(bodyOf(["one ", "two"]), {
      status: 201,
      headers: { "x-total": "2" },
    }));
    const { items, end } = await collect(clientOver(transport)
      .get("/events", { responseType: "stream" }));
    expect(textOf(items))
      .toEqual(["one ", "two"]);
    expect(end)
      .toMatchObject({ status: 201, headers: { "x-total": "2" } });
    expect(sent[0]?.url)
      .toBe("/events");
  });

  test("every verb streams, and a body-less response gives no chunks", async () => {
    const { transport } = transportWith(() => new Response(null, { status: 204 }));
    const http = clientOver(transport);
    const calls = [
      http.request("POST", "/a", { responseType: "stream", body: { n: 1 } }),
      http.delete("/a", { responseType: "stream" }),
      http.query("/a", {}, { responseType: "stream" }),
      http.post("/a", {}, { responseType: "stream" }),
      http.put("/a", {}, { responseType: "stream" }),
      http.patch("/a", {}, { responseType: "stream" }),
    ];
    for (const call of calls) {
      const { items, end } = await collect(call);
      expect(items)
        .toEqual([]);
      expect(end)
        .toMatchObject({ status: 204 });
    }
  });

  test("a status that is not 2xx ends the stream with an HttpError, and no chunk comes", async () => {
    const { transport } = transportWith(() => new Response(bodyOf(["gone"]), { status: 404 }));
    await expect(collect(clientOver(transport)
      .get("/a", { responseType: "stream" })))
      .rejects
      .toBeInstanceOf(HttpError);
  });

  test("a network failure before the response ends the stream with that error", async () => {
    const failing: HttpTransport = async () => {
      throw new Error("offline");
    };
    await expect(collect(clientOver(failing)
      .get("/a", { responseType: "stream" })))
      .rejects
      .toThrow("offline");
  });

  test("a failure while the body is read ends the stream after the chunks read before it", async () => {
    // Pulled one read at a time, so the chunk is read before the failure is raised.
    let pulls = 0;
    const body = new ReadableStream<Uint8Array>({
      pull: (controller) => {
        pulls += 1;
        if (pulls === 1) {
          controller.enqueue(new TextEncoder()
            .encode("partial"));
        } else {
          controller.error(new Error("cut"));
        }
      },
    }, { highWaterMark: 0 });
    const { transport } = transportWith(() => new Response(body, { status: 200 }));
    const seen: string[] = [];
    const cancel = await new Promise<Cancel>((resolve) => {
      const stop = run(clientOver(transport)
        .get("/a", { responseType: "stream" }), {
        next: (item) => seen.push(...textOf([item])),
        error: (error) => {
          expect((error as Error).message)
            .toBe("cut");
          resolve(stop);
        },
      });
    });
    expect(seen)
      .toEqual(["partial"]);
    // Cancelling a stream after its end does nothing, and does not fail.
    expect(() => cancel())
      .not.toThrow();
  });

  test("cancelling the stream cancels the body, and nothing more is delivered", async () => {
    let cancelled = false;
    const encoder = new TextEncoder();
    const body = new ReadableStream<Uint8Array>({
      start: (controller) => {
        controller.enqueue(encoder.encode("first"));
      },
      pull: (controller) => {
        controller.enqueue(encoder.encode("later"));
      },
      cancel: () => {
        cancelled = true;
      },
    });
    const { transport } = transportWith(() => new Response(body, { status: 200 }));
    const seen: string[] = [];
    const cancel = run(clientOver(transport)
      .get("/a", { responseType: "stream" }), {
      next: (item) => {
        seen.push(...textOf([item]));
        cancel();
      },
      ok: () => seen.push("ended"),
    });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(seen)
      .toEqual(["first"]);
    expect(cancelled)
      .toBe(true);
  });

  test("cancelling before the response cancels the request", async () => {
    const { sent, transport } = transportWith(() => new Response(bodyOf(["x"]), { status: 200 }));
    const cancel = run(clientOver(transport)
      .get("/a", { responseType: "stream" }));
    cancel();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(sent)
      .toHaveLength(1);
  });

  test("a stream is typed as a Stream of chunks; a Task call takes no stream response type", () => {
    const { transport } = transportWith(() => json({}));
    const http = clientOver(transport);
    expectTypeOf(http.get("/a", { responseType: "stream" }))
      .toEqualTypeOf<Stream<Uint8Array, Omit<HttpResponse, "body">, HttpError | Error>>();
    expectTypeOf(http.get("/a"))
      .toEqualTypeOf<Task<unknown, HttpError | Error>>();
    const wide: HttpResponseType = "text";
    // @ts-expect-error a response type that may be "stream" has no overload: it must be narrowed
    http.get("/a", { responseType: wide as "text" | "stream" });
  });
});
