import { describe, expect, test } from "vitest";
import { inject, Injector, provide, runInInjectionContext, type Provider } from "@tinker/core";
import { TimeoutError, toPromise } from "@tinker/functional";
import {
  HTTP_INTERCEPTORS,
  HTTP_PROVIDERS,
  HTTP_TRANSPORT,
  HttpClient,
  provideTimeout,
  type HttpInterceptor,
  type HttpTransport,
} from "../../index.ts";

/** What a transport saw: whether each call was aborted. */
interface Seen {
  readonly signals: AbortSignal[];
}

/**
 * A transport that answers after `delay` ms, or never when it is undefined; a call it gets is
 * aborted when its signal is.
 */
function slowTransport(delay?: number): Seen & { readonly transport: HttpTransport } {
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

/** A transport whose response starts at once, and whose body never ends. */
const stalledBody: HttpTransport = async () =>
  new Response(new ReadableStream({
    start: (controller) => controller.enqueue(new Uint8Array([104])),
  }));

/** The client over `transport`, with the default providers, then `extra`. */
function clientOver(transport: HttpTransport, ...extra: Provider[]): HttpClient {
  const { injector } = Injector.create({
    providers: [provide(HTTP_TRANSPORT, { useValue: transport }), ...HTTP_PROVIDERS, ...extra],
  });
  return runInInjectionContext(injector, () => inject(HttpClient));
}

describe("the timeout of a request", () => {
  test("past it, the request is aborted and fails with a TimeoutError", async () => {
    const { signals, transport } = slowTransport();
    const http = clientOver(transport);
    const failure = await toPromise(http.get("/slow", { timeout: 20 }))
      .catch((error: unknown) => error);
    expect(failure)
      .toBeInstanceOf(TimeoutError);
    expect(failure)
      .toMatchObject({ milliseconds: 20 });
    expect(signals[0]?.aborted)
      .toBe(true);
  });

  test("a body that stops arriving times out too", async () => {
    const http = clientOver(stalledBody);
    await expect(toPromise(http.get("/stalled", { timeout: 20, responseType: "text" })))
      .rejects
      .toBeInstanceOf(TimeoutError);
  });

  test("a response within it is the outcome; without one, there is no limit", async () => {
    const http = clientOver(slowTransport(10).transport);
    expect(await toPromise(http.get("/quick", { timeout: 1000 })))
      .toBe("done");
    expect(await toPromise(http.get("/quick")))
      .toBe("done");
  });
});

describe("provideTimeout", () => {
  test("gives every request without a timeout of its own the default", async () => {
    const http = clientOver(slowTransport().transport, ...provideTimeout(20));
    await expect(toPromise(http.post("/slow", {})))
      .rejects
      .toBeInstanceOf(TimeoutError);
  });

  test("a request's own timeout wins over it", async () => {
    const timeouts: (number | undefined)[] = [];
    const look: HttpInterceptor = (request, next) => {
      timeouts.push(request.timeout);
      return next(request);
    };
    const http = clientOver(
      slowTransport(5).transport,
      ...provideTimeout(1000),
      provide(HTTP_INTERCEPTORS, { useValue: look }),
    );
    await toPromise(http.get("/a"));
    await toPromise(http.get("/b", { timeout: 50 }));
    expect(timeouts)
      .toEqual([1000, 50]);
  });
});
