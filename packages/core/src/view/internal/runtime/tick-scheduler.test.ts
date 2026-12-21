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

test("an ordinary tick runs once, on the frame or the timer, whichever comes first", async () => {
  let runs = 0;
  scheduler(provide(WINDOW, { useValue: window }))
    .schedule(() => runs++);
  await tick();
  await nextFrame();
  expect(runs)
    .toBe(1);
});

test("an ordinary tick does not run in a microtask: writes across awaits share one tick", async () => {
  let runs = 0;
  scheduler(provide(WINDOW, { useValue: window }))
    .schedule(() => runs++);
  await Promise.resolve();
  await Promise.resolve();
  expect(runs)
    .toBe(0);
  await tick();
  expect(runs)
    .toBe(1);
});

test("with no WINDOW, as on a server, the timer runs an ordinary tick", async () => {
  let runs = 0;
  scheduler()
    .schedule(() => runs++);
  await tick();
  expect(runs)
    .toBe(1);
});

test("a render's tick runs in a microtask, so before the next task and before a paint", async () => {
  const order: string[] = [];
  setTimeout(() => {
    scheduler(provide(WINDOW, { useValue: window }))
      .schedule(() => order.push("tick"), { fromRender: true });
    setTimeout(() => order.push("next task"));
  });
  await tick();
  await tick();
  expect(order)
    .toEqual(["tick", "next task"]);
});

test("a render chain yields to the frame or timer after the limit, so rendering can happen", async () => {
  let runs = 0;
  const chain: FrameTickScheduler = scheduler(provide(WINDOW, { useValue: window }));
  const again = () => {
    runs++;
    if (runs < 250) {
      chain.schedule(again, { fromRender: true });
    }
  };
  chain.schedule(again, { fromRender: true });
  await tick();
  expect(runs)
    .toBe(100);
  await nextFrame();
  await tick();
  expect(runs)
    .toBe(250);
});

test("a render chain without a WINDOW yields to the timer after the limit", async () => {
  let runs = 0;
  const chain: FrameTickScheduler = scheduler();
  const again = () => {
    runs++;
    if (runs < 150) {
      chain.schedule(again, { fromRender: true });
    }
  };
  chain.schedule(again, { fromRender: true });
  await tick();
  expect(runs)
    .toBe(100);
  await tick();
  await tick();
  expect(runs)
    .toBe(150);
});

test("a promise loop writing on every turn still yields: its render ticks count toward the limit", async () => {
  const loopScheduler: FrameTickScheduler = scheduler();
  let ticks = 0;
  const loop = async () => {
    for (let i = 0; i < 300; i++) {
      await Promise.resolve();
      loopScheduler.schedule(() => ticks++, { fromRender: true });
    }
  };
  await loop();
  expect(ticks)
    .toBe(100);
  await tick();
  expect(ticks)
    .toBe(300);
});

test("ordinary ticks from a promise loop wait for the timer, so they never starve it", async () => {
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
    .toBe(0);
  await tick();
  expect(ticks)
    .toBe(300);
});

test("render ticks in separate tasks do not add up toward the limit", async () => {
  const separate: FrameTickScheduler = scheduler();
  let ticks = 0;
  for (let i = 0; i < 150; i++) {
    await tick();
    separate.schedule(() => ticks++, { fromRender: true });
    await Promise.resolve();
    expect(ticks)
      .toBe(i + 1);
  }
});
