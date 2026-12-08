import { describe, expect, test } from "vitest";
import { Component } from "@tinker/core";
import { provideRouter, RouterOutlet } from "@tinker/router";
import { TestBed } from "@tinker/testing";
import { GuidesLayout } from "./guides-layout.ts";
import { GUIDE_CHILDREN } from "./guides-routes.ts";

// A shell with an outlet, as the app's is: the guides are shown in it.
@Component({
  selector: "tk-stub-index-shell",
  imports: [RouterOutlet],
  template: "<router-outlet></router-outlet>",
})
class Shell {}

const ROUTES = [
  {
    path: "guides",
    component: GuidesLayout,
    loadChildren: () => Promise.resolve(GUIDE_CHILDREN),
  },
];

/** Waits for the lazy guide pages to load and the navigation they start. */
function settled(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

describe("the guides' overview", () => {
  test("has a card for each chapter, numbered, linking to its page", async () => {
    window.history.replaceState(null, "", "/guides");
    const fixture = TestBed.providers(...provideRouter(ROUTES))
      .component(Shell)
      .build();
    await settled();
    fixture.detectChanges();
    const cards = fixture.root.queryAll("a.guide-card");
    expect(cards.map((card) => card.element.getAttribute("href")))
      .toEqual([
        "/guides/creating-a-project",
        "/guides/writing-a-component",
        "/guides/services",
        "/guides/routes",
        "/guides/templates",
        "/guides/signals-and-resources",
        "/guides/http",
        "/guides/directives",
        "/guides/testing",
        "/guides/maybe-and-either",
        "/guides/tasks-and-streams",
      ]);
    expect(cards[0]!.text())
      .toContain("Chapter 1");
    expect(cards[0]!.text())
      .toContain("Creating a project");
    expect(cards[1]!.text())
      .toContain("Writing a component");
    fixture.destroy();
  });
});
