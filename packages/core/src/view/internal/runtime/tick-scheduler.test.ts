import { afterEach, expect, test, vi } from "vitest";
import { inject, Injector, provide, runInInjectionContext } from "../../../di/index.ts";
import { tick } from "../test-support.ts";
import { WINDOW } from "../tokens.ts";
import { FrameTickScheduler } from "./tick-scheduler.ts";

afterEach(() => {
  vi.unstubAllGlobals();
});

/** A FrameTickScheduler from an injector, with `providers` (the WINDOW, or none). */
function scheduler(...providers: ReturnType<typeof provide>[]): FrameTickScheduler {
  const { injector } = Injector.create({ providers: [FrameTickScheduler, ...providers] });
  return runInInjectionContext(injector, () => inject(FrameTickScheduler));
}

/** Resolves on the next animation frame. */
function nextFrame(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}

test("runs the callback once, on the frame or the timer, whichever comes first", async () => {
  let runs = 0;
  scheduler(provide(WINDOW, { useValue: window }))
    .schedule(() => runs++);
  await tick();
  await nextFrame();
  expect(runs)
    .toBe(1);
});

test("with no WINDOW, as on a server, the timer runs the callback", async () => {
  let runs = 0;
  scheduler()
    .schedule(() => runs++);
  await tick();
  expect(runs)
    .toBe(1);
});
