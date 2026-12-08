import { describe, expect, test } from "vitest";
import { Component } from "@tinker/core";
import { provideRouter, RouterOutlet } from "@tinker/router";
import { TestBed } from "@tinker/testing";
import { GuidesLayout } from "./guides-layout.ts";
import { GUIDE_CHILDREN } from "./guides-routes.ts";

// A shell with an outlet, as the app's is: the guides are shown in it.
@Component({
  selector: "tk-stub-shell",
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

describe("the guides' layout", () => {
  test("the sidebar lists the overview and the chapters, and shows the page of the URL", async () => {
    window.history.replaceState(null, "", "/guides/creating-a-project");
    const fixture = TestBed.providers(...provideRouter(ROUTES))
      .component(Shell)
      .build();
    await settled();
    fixture.detectChanges();
    const links = fixture.root.queryAll("aside a");
    expect(links.map((link) => link.text()))
      .toEqual([
        "Overview",
        "1. Creating a project",
        "2. Writing a component",
        "3. Services and injection",
        "4. Routes and navigation",
        "5. Expressive templates",
        "6. Signals and resources",
        "7. Sending HTTP requests",
        "8. Directives",
        "9. Testing",
        "10. Values that may be missing or fail",
        "11. Tasks, streams and emitters",
      ]);
    expect(links[1]!.element.getAttribute("aria-current"))
      .toBe("page");
    expect(fixture.root.text())
      .toContain("The simplest use");
    fixture.destroy();
  });
});
