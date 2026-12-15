import { describe, expect, test } from "vitest";
import { Injector, InjectionToken, inject, provide, runInInjectionContext, type Task, type Provider } from "@tinker/core";
import { map, succeed, run as runTask } from "@tinker/functional";
import {
  HTTP_TRANSPORT,
  FetchHttpBackend,
  HTTP_BACKEND,
  HttpError,
  type HttpTransport,
} from "./backend.ts";
import { HttpContext, HttpContextToken } from "./context.ts";
import { HTTP_INTERCEPTORS, type HttpInterceptor } from "./interceptors.ts";
import { type HttpResponse, HttpRequest } from "./request.ts";

/** A fetch that answers with `body` as JSON, and records each call. */
function fakeFetch(body: unknown = "ok", status = 200) {
  const calls: { url: string; init: RequestInit }[] = [];
  const fetch: HttpTransport = async (url, init) => {
    calls.push({ url, init });
    return new Response(JSON.stringify(body), {
      status,
      headers: { "content-type": "application/json" },
    });
  };
  return { calls, fetch };
}

/** The backend, with `interceptors` and `fetch`. */
function backendWith(
  fetch: HttpTransport,
  interceptors: readonly HttpInterceptor[],
): FetchHttpBackend {
  const providers: Provider[] = [
    provide(HTTP_BACKEND, { useClass: FetchHttpBackend }),
    provide(HTTP_TRANSPORT, { useValue: fetch }),
    ...interceptors.map((interceptor) => provide(HTTP_INTERCEPTORS, { useValue: interceptor })),
  ];
  const { injector } = Injector.create({ providers });
  return runInInjectionContext(injector, () => inject(HTTP_BACKEND));
}

/** Run a task and resolve with its outcome. */
function run<T, E>(task: Task<T, E>): Promise<T> {
  return new Promise((ok, error) => {
    runTask(task, { next: ok, error });
  });
}

describe("the backend's interceptors", () => {
  test("with no interceptors, a request is sent with fetch and its body is parsed", async () => {
    const { calls, fetch } = fakeFetch({ id: 1 });
    const response = await run(backendWith(fetch, [])
      .handle(new HttpRequest("GET", "/a")));
    expect(calls[0]!.url)
      .toBe("/a");
    expect(calls[0]!.init.method)
      .toBe("GET");
    expect(response.body)
      .toEqual({ id: 1 });
  });

  test("interceptors run outermost first, around the send, on the way out and back", async () => {
    const log: string[] = [];
    const logged = (name: string): HttpInterceptor => (request, next) => {
      log.push(`${name} in`);
      return map(next(request), (response) => {
        log.push(`${name} out`);
        return response;
      });
    };
    const { fetch } = fakeFetch();
    const sending = async (url: string, init: RequestInit) => {
      log.push("send");
      return fetch(url, init);
    };
    const backend = backendWith(sending, [logged("outer"), logged("inner")]);
    await run(backend.handle(new HttpRequest("GET", "/o")));
    expect(log)
      .toEqual(["outer in", "inner in", "send", "inner out", "outer out"]);
  });

  test("an interceptor can change the request before it is sent", async () => {
    const { calls, fetch } = fakeFetch();
    const auth: HttpInterceptor = (request, next) =>
      next(request.clone({ headers: { ...request.headers, authorization: "token" } }));
    await run(backendWith(fetch, [auth])
      .handle(new HttpRequest("POST", "/p", { body: 1 })));
    expect(calls[0]!.init.headers)
      .toEqual({ "authorization": "token", "content-type": "application/json" });
  });

  test("an interceptor can change the response it gets back", async () => {
    const { fetch } = fakeFetch({ raw: 1 });
    const unwrap: HttpInterceptor = (request, next) =>
      map(next(request), (response: HttpResponse) => ({
        ...response,
        body: (response.body as { raw: number }).raw,
      }));
    const response = await run(backendWith(fetch, [unwrap])
      .handle(new HttpRequest("GET", "/u")));
    expect(response.body)
      .toBe(1);
  });

  test("an interceptor can answer without calling next: fetch is not called", async () => {
    const { calls, fetch } = fakeFetch();
    const cached: HttpInterceptor = () =>
      succeed({ status: 200, headers: {}, body: "from cache" });
    const response = await run(backendWith(fetch, [cached])
      .handle(new HttpRequest("GET", "/c")));
    expect(calls)
      .toEqual([]);
    expect(response.body)
      .toBe("from cache");
  });

  test("a status that is not 2xx reaches the caller, through the interceptors, as an HttpError", async () => {
    const { fetch } = fakeFetch({ error: "down" }, 500);
    const passing: HttpInterceptor = (request, next) => next(request);
    await expect(run(backendWith(fetch, [passing])
      .handle(new HttpRequest("GET", "/f"))))
      .rejects.toBeInstanceOf(HttpError);
  });
});

const SKIP_AUTH = new HttpContextToken("SKIP_AUTH", () => false);

describe("the context of a request", () => {
  test("an interceptor gets an empty context when the request has none", async () => {
    const { fetch } = fakeFetch();
    const seen: HttpContext[] = [];
    const record: HttpInterceptor = (request, next) => {
      seen.push(request.context);
      return next(request);
    };
    await run(backendWith(fetch, [record])
      .handle(new HttpRequest("GET", "/a")));
    expect(seen[0])
      .toBeInstanceOf(HttpContext);
    expect(seen[0]?.get(SKIP_AUTH))
      .toBe(false);
  });

  test("an interceptor gets the request's context", async () => {
    const { calls, fetch } = fakeFetch();
    const skip: HttpInterceptor = (request, next) =>
      request.context.get(SKIP_AUTH)
        ? next(request)
        : next(request.clone({ headers: { authorization: "token" } }));
    const backend = backendWith(fetch, [skip]);
    await run(backend.handle(new HttpRequest("GET", "/public", {
      context: new HttpContext()
        .set(SKIP_AUTH, true),
    })));
    await run(backend.handle(new HttpRequest("GET", "/private")));
    expect(calls.map((call) => call.init.headers))
      .toEqual([{}, { authorization: "token" }]);
  });

  test("an interceptor that passes on a clone keeps the context for the inner ones", async () => {
    const { calls, fetch } = fakeFetch();
    const seen: boolean[] = [];
    const rewrite: HttpInterceptor = (request, next) => next(request.clone({ url: "/b" }));
    const record: HttpInterceptor = (request, next) => {
      seen.push(request.context.get(SKIP_AUTH));
      return next(request);
    };
    await run(backendWith(fetch, [rewrite, record])
      .handle(new HttpRequest("GET", "/a", {
        context: new HttpContext()
          .set(SKIP_AUTH, true),
      })));
    expect(seen)
      .toEqual([true]);
    expect(calls[0]!.url)
      .toBe("/b");
  });

  test("an interceptor passes a changed context on to the inner ones", async () => {
    const { fetch } = fakeFetch();
    const seen: boolean[] = [];
    const mark: HttpInterceptor = (request, next) =>
      next(request.clone({ context: request.context.set(SKIP_AUTH, true) }));
    const record: HttpInterceptor = (request, next) => {
      seen.push(request.context.get(SKIP_AUTH));
      return next(request);
    };
    await run(backendWith(fetch, [mark, record])
      .handle(new HttpRequest("GET", "/a")));
    expect(seen)
      .toEqual([true]);
  });

  test("the context is never sent", async () => {
    const { calls, fetch } = fakeFetch();
    await run(backendWith(fetch, [])
      .handle(new HttpRequest("GET", "/a", {
        context: new HttpContext()
          .set(SKIP_AUTH, true),
      })));
    expect(Object.keys(calls[0]!.init))
      .not
      .toContain("context");
  });
});

describe("the request of an HttpError", () => {
  test("is the request as the transport sent it, after the interceptors", async () => {
    const { fetch } = fakeFetch({ error: "gone" }, 404);
    const versioned: HttpInterceptor = (request, next) =>
      next(request.clone({ url: `/v2${request.url}` }));
    const error = await run(backendWith(fetch, [versioned])
      .handle(new HttpRequest("DELETE", "/todos/7")))
      .catch((failure: unknown) => failure);
    expect((error as HttpError).request.url)
      .toBe("/v2/todos/7");
    expect((error as HttpError).message)
      .toBe("DELETE /v2/todos/7: HTTP 404");
  });
});

describe("an interceptor that needs a service", () => {
  test("is provided with useFactory, which injects the service once", async () => {
    const TOKEN = new InjectionToken<() => string>("TOKEN");
    let created = 0;
    const { calls, fetch } = fakeFetch();
    const providers: Provider[] = [
      provide(HTTP_BACKEND, { useClass: FetchHttpBackend }),
      provide(HTTP_TRANSPORT, { useValue: fetch }),
      provide(TOKEN, { useValue: () => "secret" }),
      provide(HTTP_INTERCEPTORS, {
        useFactory: (): HttpInterceptor => {
          created++;
          const token = inject(TOKEN);
          return (request, next) =>
            next(request.clone({ headers: { ...request.headers, authorization: token() } }));
        },
      }),
    ];
    const { injector } = Injector.create({ providers });
    const backend = runInInjectionContext(injector, () => inject(HTTP_BACKEND));
    await run(backend.handle(new HttpRequest("GET", "/a")));
    await run(backend.handle(new HttpRequest("GET", "/b")));
    expect(calls.map((call) => call.init.headers))
      .toEqual([{ authorization: "secret" }, { authorization: "secret" }]);
    expect(created)
      .toBe(1);
  });
});
