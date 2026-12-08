import { afterEach, describe, expect, test, vi } from "vitest";
import { provideRouter } from "@tinker/router";
import { TestBed } from "@tinker/testing";

afterEach(() => {
  delete (globalThis as Record<string, unknown>).__TINKER_LOCALE__;
  vi.resetModules();
});

describe("the API shell", () => {
  test("the English build shows no note", async () => {
    const { ApiShell } = await import("./api-shell.ts");
    const ref = TestBed.providers(...provideRouter([]))
      .component(ApiShell)
      .build();
    expect(ref.root.text())
      .not.toContain("written in English only");
    ref.destroy();
  });

  test("a build in another language says the reference is in English", async () => {
    (globalThis as Record<string, unknown>).__TINKER_LOCALE__ = "it";
    vi.resetModules();
    // Loaded after the reset, with the shell, so they share one copy of @tinker/core.
    const { ApiShell } = await import("./api-shell.ts");
    const { provideRouter: freshRouter } = await import("@tinker/router");
    const { TestBed: freshTestBed } = await import("@tinker/testing");
    const ref = freshTestBed.providers(...freshRouter([]))
      .component(ApiShell)
      .build();
    expect(ref.root.query("p.api-note")
      .text())
      .toBe("The API reference is written in English only.");
    ref.destroy();
  });
});
