import { afterEach, expect, test, vi } from "vitest";
import { BrowserIdleScheduler } from "./idle-scheduler.ts";

afterEach(() => {
  vi.unstubAllGlobals();
});

test("waits for requestIdleCallback when the browser has it", async () => {
  const idle = vi.fn((callback: () => void) => callback());
  vi.stubGlobal("requestIdleCallback", idle);
  await new BrowserIdleScheduler()
    .whenIdle();
  expect(idle)
    .toHaveBeenCalledTimes(1);
});

test("waits on a timer where there is no window, as on a server", async () => {
  vi.stubGlobal("window", undefined);
  await expect(new BrowserIdleScheduler()
    .whenIdle()).resolves.toBeUndefined();
});
