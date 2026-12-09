import { afterEach, expect, test, vi } from "vitest";
import { tick } from "../test-support.ts";
import { FrameTickScheduler } from "./tick-scheduler.ts";

afterEach(() => {
  vi.unstubAllGlobals();
});

/** Resolves on the next animation frame. */
function nextFrame(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}

test("runs the callback once, on the frame or the timer, whichever comes first", async () => {
  let runs = 0;
  new FrameTickScheduler()
    .schedule(() => runs++);
  await tick();
  await nextFrame();
  expect(runs)
    .toBe(1);
});

test("without requestAnimationFrame, the timer runs the callback", async () => {
  vi.stubGlobal("requestAnimationFrame", undefined);
  let runs = 0;
  new FrameTickScheduler()
    .schedule(() => runs++);
  await tick();
  expect(runs)
    .toBe(1);
});
