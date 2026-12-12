import { describe, expect, test } from "vitest";
import { provide, WINDOW } from "@tinker/core";
import { TestBed } from "@tinker/testing";
import { InBrowser, WindowSize } from "./in-browser.ts";

describe("InBrowser", () => {
  test("shows the window's size and the time zone, without a server", async () => {
    const fixture = TestBed.component(InBrowser)
      .build();
    await fixture.whenStable();
    const zone = new Intl.DateTimeFormat()
      .resolvedOptions().timeZone;
    expect(fixture.root.text())
      .toContain(`Your window: ${window.innerWidth} × ${window.innerHeight}`);
    expect(fixture.root.text())
      .toContain(`Your time zone: ${zone}`);
    expect(fixture.root.text())
      .not.toContain("appears once the page runs");
    fixture.destroy();
  });
});

describe("WindowSize", () => {
  test("follows the window's size until it is destroyed", async () => {
    // A window of its own size, which schedules renders through the real one.
    const fake = Object.assign(new EventTarget(), {
      innerWidth: 800,
      innerHeight: 600,
      requestAnimationFrame: (callback: FrameRequestCallback) =>
        window.requestAnimationFrame(callback),
      cancelAnimationFrame: (id: number) => window.cancelAnimationFrame(id),
    });
    const fixture = TestBed.providers(provide(WINDOW, { useValue: fake as unknown as Window }))
      .component(WindowSize)
      .build();
    await fixture.whenStable();
    expect(fixture.root.text())
      .toContain("800 × 600");
    fake.innerWidth = 1024;
    fake.innerHeight = 768;
    fake.dispatchEvent(new Event("resize"));
    await fixture.whenStable();
    expect(fixture.root.text())
      .toContain("1024 × 768");
    const size = fixture.root.instance;
    fixture.destroy();
    fake.innerWidth = 10;
    fake.dispatchEvent(new Event("resize"));
    expect(size.width())
      .toBe(1024);
  });
});
