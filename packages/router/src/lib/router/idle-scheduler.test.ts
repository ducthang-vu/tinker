import { expect, test, vi } from "vitest";
import { inject, Injector, provide, runInInjectionContext, WINDOW } from "@tinker/core";
import { BrowserIdleScheduler } from "./idle-scheduler.ts";

/** A BrowserIdleScheduler from an injector, with `providers` (the WINDOW, or none). */
function idleWith(...providers: ReturnType<typeof provide>[]): BrowserIdleScheduler {
  const { injector } = Injector.create({ providers: [BrowserIdleScheduler, ...providers] });
  return runInInjectionContext(injector, () => inject(BrowserIdleScheduler));
}

test("waits for requestIdleCallback when the window has it", async () => {
  const requestIdleCallback = vi.fn((callback: () => void) => callback());
  const win = { requestIdleCallback } as unknown as Window;
  await idleWith(provide(WINDOW, { useValue: win }))
    .whenIdle();
  expect(requestIdleCallback)
    .toHaveBeenCalledTimes(1);
});

test("waits on a timer where the app has no WINDOW, as on a server", async () => {
  await expect(idleWith()
    .whenIdle()).resolves.toBeUndefined();
});
