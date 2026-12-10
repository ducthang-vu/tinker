import { expect, test, vi } from "vitest";
import { Injector, inject, provide, runInInjectionContext, WINDOW } from "@tinker/core";
import { BrowserViewport } from "./viewport.ts";

/** The browser viewport, over `win` when it is given. */
function viewport(win?: Window): BrowserViewport {
  const { injector } = Injector.create({
    providers: [
      BrowserViewport,
      ...(win === undefined ? [] : [provide(WINDOW, { useValue: win })]),
    ],
  });
  return runInInjectionContext(injector, () => inject(BrowserViewport));
}

test("the viewport reads and scrolls the window", () => {
  const scrollTo = vi.fn();
  const win = { scrollY: 120, scrollTo } as unknown as Window;
  const view = viewport(win);
  expect(view.scrollY())
    .toBe(120);
  view.scrollTo(40);
  expect(scrollTo)
    .toHaveBeenCalledWith(0, 40);
});

test("without a WINDOW, as on a server, the page is at the top and does not scroll", () => {
  const view = viewport();
  expect(view.scrollY())
    .toBe(0);
  expect(() => view.scrollTo(40)).not.toThrow();
});
