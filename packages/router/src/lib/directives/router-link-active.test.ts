import { expect, test } from "vitest";
import { Component } from "@tinker/core";
import { TestBed } from "@tinker/testing";
import { RouterLink } from "./router-link.ts";
import { RouterLinkActive } from "./router-link-active.ts";
import { nested } from "../destination/test-builder.ts";
import { provideTestRoutes } from "../testing/harness.ts";
import { Router } from "../router/router.ts";
import { AppPathBuilder } from "../destination/app-path-builder.ts";

@Component({
  selector: "tk-nav",
  imports: [RouterLink, RouterLinkActive],
  template: `
    <a id="todos" routerlink="/todos" routerLinkActive="active">Todos</a>
    <a id="home" routerlink="/" routerLinkActive="active" [routerLinkActiveExact]="true">Home</a>
    <a id="done" routerlink="/todos" [queryParams]="{ tab: 'done' }" routerLinkActive="active" [mustMatchQuery]="true">Done</a>
    <a id="top" routerlink="/todos#top" routerLinkActive="active" [mustMatchFragment]="true">Top</a>
  `,
})
class Nav {}

const ROUTES = [
  { path: "", component: Nav },
  nested({ path: "todos" }, [
    { path: "", component: Nav },
    { path: ":id", component: Nav },
  ]),
];

/** Whether the link with `id` has the class `active`, on a nav at `url`. */
function activeAt(url: string, id: string): boolean {
  const fixture = TestBed.providers(...provideTestRoutes(ROUTES, { url }))
    .component(Nav)
    .build();
  const active = fixture.root.query(`#${id}`).element.classList.contains("active");
  fixture.destroy();
  return active;
}

test("a link is active on its path and the paths below it", () => {
  expect(activeAt("/todos/7", "todos"))
    .toBe(true);
});

test("an exact link is active only on its own path", () => {
  expect(activeAt("/todos/7", "home"))
    .toBe(false);
  expect(activeAt("/", "home"))
    .toBe(true);
});

test("mustMatchQuery makes the query part of the match", () => {
  expect(activeAt("/todos?tab=done", "done"))
    .toBe(true);
  expect(activeAt("/todos?tab=open", "done"))
    .toBe(false);
});

test("mustMatchFragment makes the fragment part of the match", () => {
  expect(activeAt("/todos#top", "top"))
    .toBe(true);
  expect(activeAt("/todos", "top"))
    .toBe(false);
});

test("the directive needs the link's routerlink on the same element", () => {
  @Component({ selector: "tk-bare", imports: [RouterLinkActive], template: "<a routerLinkActive=\"active\">x</a>" })
  class Bare {}
  expect(() => TestBed.providers(...provideTestRoutes(ROUTES))
    .component(Bare)
    .build())
    .toThrow();
});

test("a class is removed when the link stops being active", async () => {
  const fixture = TestBed.providers(...provideTestRoutes(ROUTES, { url: "/todos/7" }))
    .component(Nav)
    .build();
  const todos = fixture.root.query("#todos").element;
  expect(todos.classList.contains("active"))
    .toBe(true);
  fixture.get(Router)
    .navigate(fixture.get(AppPathBuilder)
      .parse("/")
      .build());
  await fixture.whenStable();
  fixture.detectChanges();
  expect(todos.classList.contains("active"))
    .toBe(false);
  fixture.destroy();
});

test("a link with no destination is never active", () => {
  @Component({
    selector: "tk-none",
    imports: [RouterLink, RouterLinkActive],
    template: "<a [routerlink]=\"undefined\" routerLinkActive=\"active\">x</a>",
  })
  class NoDestination {}
  const fixture = TestBed.providers(...provideTestRoutes(ROUTES))
    .component(NoDestination)
    .build();
  expect(fixture.root.query("a").element.classList.contains("active"))
    .toBe(false);
  fixture.destroy();
});

test("a class stays while the link stays active across a navigation", async () => {
  const fixture = TestBed.providers(...provideTestRoutes(ROUTES, { url: "/todos/7" }))
    .component(Nav)
    .build();
  fixture.get(Router)
    .navigate(fixture.get(AppPathBuilder)
      .parse("/todos/8")
      .build());
  await fixture.whenStable();
  fixture.detectChanges();
  expect(fixture.root.query("#todos").element.classList.contains("active"))
    .toBe(true);
  fixture.destroy();
});
