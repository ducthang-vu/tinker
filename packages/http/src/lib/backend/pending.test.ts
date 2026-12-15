import { expect, test } from "vitest";
import {
  Component,
  inject,
  Injector,
  PendingTasks,
  provide,
  renderToString,
  runInInjectionContext,
} from "@tinker/core";
import { toPromise } from "@tinker/functional";
import { HttpClient } from "../client/client.ts";
import { HTTP_PROVIDERS } from "../providers.ts";
import { httpResource } from "../resource/resource.ts";
import { HTTP_TRANSPORT, type HttpTransport } from "./backend.ts";

/** A transport that answers `body` as JSON after `ms` milliseconds. */
function slowTransport(body: unknown, ms: number): HttpTransport {
  return () => new Promise((resolve) => {
    setTimeout(() => resolve(new Response(JSON.stringify(body), {
      headers: { "content-type": "application/json" },
    })), ms);
  });
}

test("a request is pending work while it runs", async () => {
  const pending = new PendingTasks();
  const { injector } = Injector.create({
    providers: [
      provide(PendingTasks, { useValue: pending }),
      provide(HTTP_TRANSPORT, { useValue: slowTransport({}, 10) }),
      ...HTTP_PROVIDERS,
    ],
  });
  const http = runInInjectionContext(injector, () => inject(HttpClient));
  const sent = toPromise(http.get("/todos"));
  expect(pending.idle())
    .toBe(false);
  await sent;
  expect(pending.idle())
    .toBe(true);
});

test("a request that fails is no longer pending", async () => {
  const pending = new PendingTasks();
  const failing: HttpTransport = () => Promise.reject(new Error("offline"));
  const { injector } = Injector.create({
    providers: [
      provide(PendingTasks, { useValue: pending }),
      provide(HTTP_TRANSPORT, { useValue: failing }),
      ...HTTP_PROVIDERS,
    ],
  });
  const http = runInInjectionContext(injector, () => inject(HttpClient));
  await expect(toPromise(http.get("/todos"))).rejects.toThrow("offline");
  expect(pending.idle())
    .toBe(true);
});

test("a server renders a page with its httpResource loaded, not loading", async () => {
  @Component({ selector: "tk-app", template: "<p>{{ user.value().name }}</p>" })
  class Profile {
    readonly user = httpResource<{ name: string }>("/user", { default: { name: "loading" } });
  }
  const document = window.document.implementation.createHTMLDocument("");
  document.body.innerHTML = "<tk-app></tk-app>";
  const { html } = await renderToString(Profile, {
    document,
    providers: [provide(HTTP_TRANSPORT, { useValue: slowTransport({ name: "Ada" }, 20) }), ...HTTP_PROVIDERS],
  });
  expect(html)
    .toContain("<p>Ada</p>");
});
