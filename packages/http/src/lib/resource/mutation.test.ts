import { describe, expect, test } from "vitest";
import { Injector, provide, runInInjectionContext, resource, type Task, type Provider } from "@tinker/core";
import { tick } from "../../../../core/src/view/internal/test-support.ts";
import { Left, Right, succeed } from "@tinker/functional";
import {
  FetchHttpBackend,
  HTTP_BACKEND,
  HTTP_TRANSPORT,
  type HttpTransport,
} from "../backend/backend.ts";
import { HttpContext, HttpContextToken } from "../backend/context.ts";
import { HTTP_INTERCEPTORS, type HttpInterceptor } from "../backend/interceptors.ts";
import { httpDelete, httpPatch, httpPost, httpPut } from "./mutation.ts";

/** A transport that answers each call with `respond`, and records the requests it got. */
type Sent = { url: string; init: RequestInit };

function transportWith(respond: () => Response) {
  const sent: Sent[] = [];
  const transport: HttpTransport = async (url, init) => {
    sent.push({ url, init });
    return respond();
  };
  return { sent, transport };
}

/** The first request the transport got. */
function first(sent: readonly Sent[]): Sent {
  return sent[0] as Sent;
}

/** Create the mutations in the context of the backend, with `transport` and `interceptors`. */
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

describe("httpPost", () => {
  test("sends the input as a JSON body and gives the response body", async () => {
    const { sent, transport } = transportWith(() => json({ id: 7 }));
    const create = inBackend(transport, () => httpPost<{ title: string }, { id: number }>("/todos"));
    create.mutate({ title: "write" });
    await tick();
    expect(first(sent).url)
      .toBe("/todos");
    expect(first(sent).init.method)
      .toBe("POST");
    expect(first(sent).init.body)
      .toBe(JSON.stringify({ title: "write" }));
    expect(create.result())
      .toEqual({ id: 7 });
    expect(create.outcome())
      .toBe("succeeded");
  });

  test("builds the URL from the input, and sends the headers", async () => {
    const { sent, transport } = transportWith(() => json({}));
    const save = inBackend(transport, () =>
      httpPost<{ id: number }>((input) => `/todos/${input.id}`, { headers: { "x-team": "core" } }));
    save.mutate({ id: 3 });
    await tick();
    expect(first(sent).url)
      .toBe("/todos/3");
    expect(first(sent).init.headers)
      .toEqual({ "x-team": "core", "content-type": "application/json" });
  });

  test("a status that is not 2xx is the error", async () => {
    const { transport } = transportWith(() => json({ error: "invalid" }, 422));
    const create = inBackend(transport, () => httpPost<{}>("/todos"));
    create.mutate({});
    await tick();
    expect(create.outcome())
      .toBe("failed");
    expect(create.error()?.message)
      .toBe("POST /todos: HTTP 422");
  });

  test("a success updates the resource through onSuccess", async () => {
    const { transport } = transportWith(() => json({ id: 9 }));
    const { list, create } = inBackend(transport, () => {
      const list = resource<number[], Error>(() => succeed([1]), { default: [], lazy: true });
      list.reload();
      const create = httpPost<{}, { id: number }, number[]>("/todos", {
        resource: list,
        onSuccess: (current, made) => [...current, made.id],
      });
      return { list, create };
    });
    create.mutate({});
    await tick();
    expect(list.value())
      .toEqual([1, 9]);
  });
});

describe("httpPut and httpPatch", () => {
  test("PUT sends the input as the body", async () => {
    const { sent, transport } = transportWith(() => json({ ok: true }));
    const replace = inBackend(transport, () => httpPut<{ title: string }>("/todos/1"));
    replace.mutate({ title: "new" });
    await tick();
    expect(first(sent).init.method)
      .toBe("PUT");
    expect(first(sent).init.body)
      .toBe(JSON.stringify({ title: "new" }));
  });

  test("PATCH sends the input as the body", async () => {
    const { sent, transport } = transportWith(() => json({ ok: true }));
    const edit = inBackend(transport, () => httpPatch<{ done: boolean }>("/todos/1"));
    edit.mutate({ done: true });
    await tick();
    expect(first(sent).init.method)
      .toBe("PATCH");
    expect(first(sent).init.body)
      .toBe(JSON.stringify({ done: true }));
  });
});

describe("httpDelete", () => {
  test("sends no body, and the input builds the URL", async () => {
    const { sent, transport } = transportWith(() => new Response(null, { status: 204 }));
    const remove = inBackend(transport, () => httpDelete<number>((id) => `/todos/${id}`));
    remove.mutate(5);
    await tick();
    expect(first(sent).url)
      .toBe("/todos/5");
    expect(first(sent).init.method)
      .toBe("DELETE");
    expect(first(sent).init.body)
      .toBeUndefined();
    expect(remove.outcome())
      .toBe("succeeded");
  });
});

describe("the context of a mutation", () => {
  test("the context of the options reaches the interceptors on each call", async () => {
    const TAG = new HttpContextToken("TAG", () => "none");
    const tags: string[] = [];
    const record: HttpInterceptor = (request, next) => {
      tags.push(request.context.get(TAG));
      return next(request);
    };
    const { transport } = transportWith(() => json({}));
    const save = inBackend(transport, () =>
      httpPut<{ id: number }>((input) => `/todos/${input.id}`, { context: new HttpContext()
        .set(TAG, "save") }), [record]);
    save.mutate({ id: 1 });
    await tick();
    expect(tags)
      .toEqual(["save"]);
  });
});

describe("the response type of a mutation", () => {
  test("the response type of the options reads the body of each call", async () => {
    const { transport } = transportWith(() => json({ id: 1 }));
    const exportCsv = inBackend(transport, () =>
      httpPost<{ year: number }, string>("/export", { responseType: "text" }));
    exportCsv.mutate({ year: 2026 });
    await tick();
    expect(exportCsv.result())
      .toBe("{\"id\":1}");
  });
});

describe("the params and fetch options of a mutation", () => {
  test("fixed params and fetch options go with each call", async () => {
    const { sent, transport } = transportWith(() => json({}));
    const create = inBackend(transport, () =>
      httpPost<{ title: string }>("/todos", { params: { notify: true }, fetchOptions: { keepalive: true } }));
    create.mutate({ title: "a" });
    await tick();
    expect(first(sent).url)
      .toBe("/todos?notify=true");
    expect(first(sent).init)
      .toMatchObject({ keepalive: true });
  });

  test("params can be built from the input of the call, like the URL", async () => {
    const { sent, transport } = transportWith(() => json({}));
    const save = inBackend(transport, () =>
      httpPut<{ id: number; shared: boolean }>((todo) => `/todos/${todo.id}`, {
        params: (todo) => ({ notify: todo.shared }),
      }));
    save.mutate({ id: 3, shared: false });
    await tick();
    expect(first(sent).url)
      .toBe("/todos/3?notify=false");
  });
});

describe("the parse option of the mutations", () => {
  /** The id of a created todo, or why the body has none. */
  const created = (body: unknown) =>
    typeof body === "object" && body !== null && "id" in body && typeof body.id === "number"
      ? Right.of<number, Error>(body.id)
      : Left.of<Error, number>(new Error("expected an id"));

  test("a body parse accepts is the result", async () => {
    const { transport } = transportWith(() => json({ id: 4, title: "write" }));
    const create = inBackend(transport, () => httpPost<{ title: string }, number>("/todos", { parse: created }));
    create.mutate({ title: "write" });
    await tick();
    expect(create.result())
      .toBe(4);
  });

  test("a body parse refuses fails the call, naming the request", async () => {
    const { transport } = transportWith(() => json({ title: "write" }));
    const create = inBackend(transport, () => httpPost<{ title: string }, number>("/todos", { parse: created }));
    create.mutate({ title: "write" });
    await tick();
    expect(create.outcome())
      .toBe("failed");
    expect(create.error()?.message)
      .toBe("The body of POST /todos is not valid: expected an id");
  });
});

describe("the timeout option of the mutations", () => {
  test("goes with every call", async () => {
    const timeouts: (number | undefined)[] = [];
    const look: HttpInterceptor = (request, next) => {
      timeouts.push(request.timeout);
      return next(request);
    };
    const { transport } = transportWith(() => json({}));
    const save = inBackend(transport, () => httpPut<{}>("/todos/1", { timeout: 2000 }), [look]);
    save.mutate({});
    await tick();
    expect(timeouts)
      .toEqual([2000]);
  });
});
