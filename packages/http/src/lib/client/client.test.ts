import { describe, expect, expectTypeOf, test } from "vitest";
import { inject, Injector, provide, runInInjectionContext, type Provider, type Task } from "@tinker/core";
import { Left, Right, run, toPromise, type Either } from "@tinker/functional";
import {
  HTTP_INTERCEPTORS,
  HTTP_PROVIDERS,
  HTTP_TRANSPORT,
  HttpClient,
  HttpContext,
  HttpContextToken,
  HttpError,
  type HttpInterceptor,
  type HttpResponse,
  type HttpTransport,
} from "../../index.ts";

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
