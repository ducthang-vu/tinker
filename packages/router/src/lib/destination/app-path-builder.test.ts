import { nested } from "./test-builder.ts";
import { levelsOf } from "../router/match.ts";
import { seedChildren } from "../router/lazy-children.ts";
import { describe, expect, test } from "vitest";
import { Injector, inject, provide, runInInjectionContext, signal } from "@tinker/core";
import { provideRouter } from "../router/provide-router.ts";
import { Router } from "../router/router.ts";
import type { Route } from "../router/route.ts";
import { ActivatedRoute } from "../state/activated-route.ts";
import { AppPathBuilder, ParseError } from "./app-path-builder.ts";
import { builderOver } from "./test-builder.ts";
import { browserRouterProviders } from "../state/next-render-hooks.fake.ts";
import { testRouterProviders } from "../state/next-render-hooks.fake.ts";

class Page {}

/** The todos (a list under `""`, a detail under `:id`) and a home page. */
const TREE: Route[] = [
  nested({
    path: "todos",
    component: Page }, [
    { path: "", component: Page },
    { path: ":id", component: Page },
  ]),
  { path: "home", component: Page },
];

/** The parse error of a step, or throws when it does not fail. */
function errorOf(step: () => unknown): ParseError {
  try {
    step();
  } catch (error) {
    if (error instanceof ParseError) {
      return error;
    }
    throw error;
  }
  throw new Error("expected the step to fail");
}

/** A router over `routes`, at `url`, and the builder it provides at the root. */
function routerOver(routes: readonly Route[], url = "/") {
  window.history.replaceState(null, "", url);
  const { injector, destroy } = Injector.create({ providers: browserRouterProviders(routes) });
  return {
    urls: runInInjectionContext(injector, () => inject(AppPathBuilder)),
    router: runInInjectionContext(injector, () => inject(Router)),
    destroy,
  };
}

describe("steps that add segments", () => {
  test("several arguments are segments, a param taking any value", () => {
    expect(builderOver(TREE)
      .to("todos", "7")
      .build()
      .format())
      .toBe("/todos/7");
  });

  test("one string is split on slashes", () => {
    expect(builderOver(TREE)
      .to("todos/7")
      .build()
      .format())
      .toBe("/todos/7");
  });

  test("an empty single string adds nothing", () => {
    expect(builderOver(TREE)
      .to("todos")
      .to("")
      .to("7")
      .build()
      .format())
      .toBe("/todos/7");
  });

  test("the root alone is built only when a route takes the root", () => {
    const error = errorOf(() => builderOver(TREE)
      .build());
    expect(error.reason)
      .toBe("NO_ROUTE");
    expect(error.at)
      .toBe("");
  });

  test("a segment that no route takes throws a no-route ParseError, naming it", () => {
    const error = errorOf(() => builderOver(TREE)
      .to("nope"));
    expect(error.reason)
      .toBe("NO_ROUTE");
    expect(error.at)
      .toBe("nope");
  });

  test("a segment with a slash is encoded, so a param takes it as one value", () => {
    expect(builderOver(TREE)
      .to("todos", "a/b")
      .build()
      .format())
      .toBe("/todos/a%2Fb");
  });

  test("a segment below a route with no children throws", () => {
    expect(() => builderOver(TREE)
      .to("home", "x"))
      .toThrow(ParseError);
  });

  test("a path that stops short of a route cannot be built: build throws, naming the segment", () => {
    const group: Route[] = [
      nested({ path: "group", component: Page }, [{ path: ":id", component: Page }]),
    ];
    const error = errorOf(() => builderOver(group)
      .to("group")
      .build());
    expect(error.reason)
      .toBe("NO_ROUTE");
    expect(error.at)
      .toBe("group");
  });

  test("the same steps with a segment that reaches a route build", () => {
    expect(builderOver(TREE)
      .to("todos", "7")
      .build()
      .format())
      .toBe("/todos/7");
  });

  test("a builder can be kept and extended in more than one direction", () => {
    const todos = builderOver(TREE)
      .to("todos");
    expect(todos.to("7")
      .build()
      .format())
      .toBe("/todos/7");
    expect(todos.to("")
      .build()
      .format())
      .toBe("/todos");
  });

  test("a segment after an empty route is taken from the parent", () => {
    expect(builderOver(TREE)
      .to("todos", "")
      .parse("7")
      .build()
      .format())
      .toBe("/todos/7");
  });

  test("a ** route takes the rest of the URL in one level", () => {
    const tree: Route[] = [{ path: "home", component: Page }, { path: "**", component: Page }];
    expect(builderOver(tree)
      .to("nowhere", "a", "b")
      .build()
      .format())
      .toBe("/nowhere/a/b");
  });

  test("a ** route catches a param-less segment after it", () => {
    const tree: Route[] = [{ path: "**", component: Page }];
    expect(builderOver(tree)
      .parse("/anything")
      .build()
      .format())
      .toBe("/anything");
  });
});

describe("parse", () => {
  test("an absolute URL is read from the root, with its query and fragment", () => {
    const destination = builderOver(TREE)
      .parse("/todos/7?tab=done#top")
      .build();
    expect(destination.segments)
      .toEqual([
        { kind: "segment", value: "todos" },
        { kind: "param", name: "id", value: "7" },
      ]);
    expect(destination.query)
      .toEqual({ tab: "done" });
    expect(destination.fragment)
      .toBe("top");
  });

  test("a relative URL continues from the position, and a leading slash starts at the root", () => {
    const todos = builderOver(TREE)
      .to("todos");
    expect(todos.parse("7")
      .build()
      .format())
      .toBe("/todos/7");
    expect(todos.parse("/home")
      .build()
      .format())
      .toBe("/home");
  });

  test("the segments are percent-decoded", () => {
    expect(builderOver(TREE)
      .parse("/todos/a%20b")
      .build().segments)
      .toEqual([
        { kind: "segment", value: "todos" },
        { kind: "param", name: "id", value: "a b" },
      ]);
  });

  test("empty query pairs are skipped, and a pair without a value is empty", () => {
    expect(builderOver(TREE)
      .parse("/home?a=1&&flag")
      .build().query)
      .toEqual({ a: "1", flag: "" });
  });

  test("a URL that no route takes throws a no-route ParseError, naming the segment", () => {
    const error = errorOf(() => builderOver(TREE)
      .parse("/nowhere"));
    expect(error.reason)
      .toBe("NO_ROUTE");
    expect(error.at)
      .toBe("nowhere");
  });

  test("a segment below a route with no children throws no-route", () => {
    expect(errorOf(() => builderOver(TREE)
      .parse("/home/extra")).at)
      .toBe("extra");
  });

  test("a malformed percent-encoding throws a malformed ParseError in the path, query or fragment", () => {
    expect(errorOf(() => builderOver(TREE)
      .parse("/todos/%E0%A4%A")).reason)
      .toBe("MALFORMED");
    expect(errorOf(() => builderOver(TREE)
      .parse("/home?a=%E0%A4%A")).reason)
      .toBe("MALFORMED");
    expect(errorOf(() => builderOver(TREE)
      .parse("/home#%E0%A4%A")).reason)
      .toBe("MALFORMED");
    expect(errorOf(() => builderOver(TREE)
      .parse("/home?%E0%A4%A=1")).reason)
      .toBe("MALFORMED");
  });
});

describe("up", () => {
  test("up goes back to the parent", () => {
    expect(builderOver(TREE)
      .to("todos", "7")
      .up()
      .build()
      .format())
      .toBe("/todos");
  });

  test("up at the root throws", () => {
    expect(() => builderOver(TREE)
      .up())
      .toThrow("up: already at the root");
  });
});

describe("query and fragment", () => {
  test("query pairs come after the path, and the fragment last", () => {
    expect(builderOver(TREE)
      .to("home")
      .withQuery({ a: "1" })
      .withQuery({ b: "2" })
      .withFragment("top")
      .build()
      .format())
      .toBe("/home?a=1&b=2#top");
  });

  test("a later query with the same name replaces the earlier value", () => {
    expect(builderOver(TREE)
      .to("home")
      .withQuery({ a: "1" })
      .withQuery({ a: "2" })
      .build()
      .query)
      .toEqual({ a: "2" });
  });

  test("after a fragment, a query or another fragment throws", () => {
    const hashed = builderOver(TREE)
      .to("home")
      .withFragment("top");
    expect(() => hashed.withQuery({ a: "1" }))
      .toThrow("withQuery: the fragment comes last");
    expect(() => hashed.withFragment("again"))
      .toThrow("withFragment: the fragment is already set");
  });

  test("after a fragment, only build is left", () => {
    expect(() => builderOver(TREE)
      .to("home")
      .withFragment("top")
      .to("todos"))
      .toThrow("the path comes before the query and the fragment");
  });

  test("after a query, a path step throws", () => {
    const queried = builderOver(TREE)
      .to("home")
      .withQuery({ a: "1" });
    expect(() => queried.to("todos"))
      .toThrow("the path comes before the query and the fragment");
    expect(() => queried.parse("/todos"))
      .toThrow("the path comes before the query and the fragment");
    expect(() => queried.up())
      .toThrow("the path comes before the query and the fragment");
    expect(() => queried.relativeTo())
      .toThrow("the path comes before the query and the fragment");
  });

  test("a parse can add a query and fragment after the path", () => {
    expect(builderOver(TREE)
      .to("home")
      .parse("?a=1#x")
      .build()
      .format())
      .toBe("/home?a=1#x");
  });
});

describe("the injected builder", () => {
  test("the root builder starts at the root of the router's routes", () => {
    const { urls, destroy } = routerOver(TREE);
    expect(urls.to("todos", "7")
      .build()
      .format())
      .toBe("/todos/7");
    destroy();
  });

  test("the root builder's relativeTo with no argument starts at the root", () => {
    const { urls, destroy } = routerOver(TREE, "/todos/7");
    expect(urls.relativeTo()
      .to("home")
      .build()
      .format())
      .toBe("/home");
    destroy();
  });

  test("relativeTo a route starts at it, with the parts it was reached by", () => {
    const { urls, router, destroy } = routerOver(TREE, "/todos/7");
    const detail = router.activated()[2];
    if (detail === undefined) {
      throw new Error("no detail level");
    }
    expect(urls.relativeTo(detail)
      .withQuery({ tab: "done" })
      .build()
      .format())
      .toBe("/todos/7?tab=done");
    destroy();
  });

  test("a builder provided in a component: relativeTo with no argument is that component's route", () => {
    const { router, destroy } = routerOver(TREE, "/todos/7");
    const detail = router.activated()[2];
    if (detail === undefined) {
      throw new Error("no detail level");
    }
    const { injector, destroy: destroyAt } = Injector.create({
      providers: [
        provide(Router, { useValue: router }),
        provide(ActivatedRoute, { useValue: detail }),
        provide(AppPathBuilder, { useClass: AppPathBuilder }),
      ],
    });
    const urls = runInInjectionContext(injector, () => inject(AppPathBuilder));
    expect(urls.relativeTo()
      .withQuery({ tab: "done" })
      .build()
      .format())
      .toBe("/todos/7?tab=done");
    destroyAt();
    destroy();
  });
});

describe("a lazy route that is not loaded yet", () => {
  const LAZY: Route[] = [
    { path: "home", component: Page },
    { path: "lazy", loadChildren: () => new Promise(() => undefined) },
  ];

  test("the builder takes the segments under it, since the navigation checks them", () => {
    expect(builderOver(LAZY)
      .to("lazy", "anything", "deeper")
      .build()
      .format())
      .toBe("/lazy/anything/deeper");
  });

  test("parse takes the segments under it as written", () => {
    expect(builderOver(LAZY)
      .parse("/lazy/7/x")
      .build().segments)
      .toEqual([
        { kind: "segment", value: "lazy" },
        { kind: "segment", value: "7" },
        { kind: "segment", value: "x" },
      ]);
  });
});

describe("an empty-path route that is a layout", () => {
  const LAYOUT: Route[] = [nested({
    path: "shell",
    component: Page }, [nested({
    path: "",
    component: Page }, [{ path: ":id", component: Page }])])];

  test("a segment below the layout is taken through it, and the layout writes nothing", () => {
    expect(builderOver(LAYOUT)
      .to("shell", "7")
      .build()
      .format())
      .toBe("/shell/7");
  });

  test("a segment that no child of the layout takes is a no-route error", () => {
    const listOnly: Route[] = [nested({
      path: "shell",
      component: Page }, [nested({ path: "", component: Page }, [{ path: "list", component: Page }])])];
    const error = errorOf(() => builderOver(listOnly)
      .to("shell", "nope"));
    expect(error.reason)
      .toBe("NO_ROUTE");
    expect(error.at)
      .toBe("nope");
  });
});

describe("a URL from outside the app stays in the app (docs/sanitization.md, I1)", () => {
  test.each([
    ["//evil.example/x", "/evil.example/x"],
    ["/\\evil.example", "/%5Cevil.example"],
    ["\\\\evil.example", "/%5C%5Cevil.example"],
    ["https://evil.example/", "/https%3A/evil.example"],
    ["javascript:alert(1)", "/javascript%3Aalert(1)"],
    ["/\t/evil.example", "/%09/evil.example"],
  ])("%j is the path %j of this origin", (raw, path) => {
    const href = builderOver([{ path: "**", component: Page }])
      .parse(raw)
      .build()
      .format();
    expect(href)
      .toBe(path);
    expect(new URL(href, "https://app.example/").origin)
      .toBe("https://app.example");
  });
});

/** A root over `routes`, seeded as the router seeds it, for matching a URL against them. */
function rootOver(routes: readonly Route[]): Route {
  const root: Route = { path: "", loadChildren: () => Promise.resolve(routes) };
  seedChildren(root, routes);
  return root;
}

test("a path whose first sibling cannot finish it is AMBIGUOUS, not built to that sibling", () => {
  const tree: Route[] = [
    nested({ path: "a", component: Page }, [{ path: "x", component: Page }]),
    { path: ":id", component: Page },
  ];
  const error = errorOf(() => builderOver(tree)
    .to("a")
    .build());
  expect(error.reason)
    .toBe("AMBIGUOUS");
});

test("the first child in declaration order takes a segment, so a param before a literal takes it", () => {
  const id: Route = { path: ":id", component: Page };
  const tree: Route[] = [id, { path: "new", component: Page }];
  expect(builderOver(tree)
    .to("new")
    .build()
    .format())
    .toBe("/new");
  expect(levelsOf(rootOver(tree), ["new"])?.[1]?.route)
    .toBe(id);
});

test("a built path is the one the matcher reaches", () => {
  const kids: Route[] = [
    { path: "", component: Page },
    { path: ":id", component: Page },
  ];
  const tree: Route[] = [nested({ path: "todos", component: Page }, kids)];
  seedChildren(tree[0] as Route, kids);
  expect(builderOver(tree)
    .to("todos", "7")
    .build()
    .format())
    .toBe("/todos/7");
  expect(levelsOf(rootOver(tree), ["todos", "7"])
    ?.at(-1)?.route)
    .toBe(kids[1]);
});
