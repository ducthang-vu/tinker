import { expect, test } from "vitest";
import { Injector, provide, runInInjectionContext } from "@tinker/core";
import { None } from "@tinker/functional";
import { ActivatedRoute } from "./activated-route.ts";
import { routeParam } from "./route-param.ts";
import type { Route } from "../router/route.ts";

class Todo {}

/** Runs `fn` in the injection context of a component shown for `route` with `params`. */
function inComponent<T>(route: Route, params: Record<string, string>, fn: () => T): T {
  const activated = new ActivatedRoute(route, params, [], None.of());
  const { injector, destroy } = Injector.create({
    providers: [provide(ActivatedRoute, { useValue: activated })],
  });
  try {
    return runInInjectionContext(injector, fn);
  } finally {
    destroy();
  }
}

test("gives the value of the param of the route", () => {
  const route: Route = { path: ":id", component: Todo };
  const id = inComponent(route, { id: "7" }, () => routeParam("id"));
  expect(id())
    .toBe("7");
});

test("throws when the name is not the param of the route", () => {
  const route: Route = { path: ":id", component: Todo };
  expect(() => inComponent(route, { id: "7" }, () => routeParam("name")))
    .toThrow(
      "The route \":id\" has no param \"name\"",
    );
});

test("throws when the route has no param", () => {
  const route: Route = { path: "todos", component: Todo };
  expect(() => inComponent(route, {}, () => routeParam("id")))
    .toThrow(
      "The route \"todos\" has no param \"id\"",
    );
});

test("throws when the URL gives the param no value", () => {
  const route: Route = { path: ":id", component: Todo };
  const id = inComponent(route, {}, () => routeParam("id"));
  expect(() => id())
    .toThrow("The URL gives no value for the param \"id\"");
});
