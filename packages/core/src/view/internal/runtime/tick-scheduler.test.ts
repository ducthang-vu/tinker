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

test("runs the tick before the next task, so before a paint can show stale state", async () => {
  const order: string[] = [];
  setTimeout(() => {
    scheduler(provide(WINDOW, { useValue: window }))
      .schedule(() => order.push("tick"));
    setTimeout(() => order.push("next task"));
  });
  await tick();
  await tick();
  expect(order)
    .toEqual(["tick", "next task"]);
});

test("a chain of ticks yields to the frame or timer after the limit, so rendering can happen", async () => {
  let runs = 0;
  const chain: FrameTickScheduler = scheduler(provide(WINDOW, { useValue: window }));
  const again = () => {
    runs++;
    if (runs < 250) {
      chain.schedule(again);
    }
  };
  chain.schedule(again);
  await tick();
  expect(runs)
    .toBe(100);
  await nextFrame();
  await tick();
  expect(runs)
    .toBe(250);
});

test("a chain of ticks without a WINDOW yields to the timer after the limit", async () => {
  let runs = 0;
  const chain: FrameTickScheduler = scheduler();
  const again = () => {
    runs++;
    if (runs < 150) {
      chain.schedule(again);
    }
  };
  chain.schedule(again);
  await tick();
  expect(runs)
    .toBe(100);
  await tick();
  await tick();
  expect(runs)
    .toBe(150);
});

test("ticks scheduled from a promise loop count toward the limit, so the timer gets a turn", async () => {
  const loopScheduler: FrameTickScheduler = scheduler();
  let ticks = 0;
  const loop = async () => {
    for (let i = 0; i < 300; i++) {
      await Promise.resolve();
      loopScheduler.schedule(() => ticks++);
    }
  };
  await loop();
  expect(ticks)
    .toBe(100);
  await tick();
  expect(ticks)
    .toBe(300);
});

test("ticks in separate tasks do not add up toward the limit", async () => {
  const separate: FrameTickScheduler = scheduler();
  let ticks = 0;
  for (let i = 0; i < 150; i++) {
    await tick();
    separate.schedule(() => ticks++);
    await Promise.resolve();
    expect(ticks)
      .toBe(i + 1);
  }
});
