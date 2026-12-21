import { describe, expect, test } from "vitest";
import { inject, Injector, provide, runInInjectionContext } from "../../../di/index.ts";
import { TICK_SCHEDULER } from "../tokens.ts";
import type { TickOptions, TickScheduler } from "./tick-scheduler.ts";
import { Ticker } from "./ticker.ts";

/** A scheduler that holds its runs until the test runs them, as a frame or a timer would. */
class Held implements TickScheduler {
  private held: (() => void)[] = [];

  /** How many runs are held. */
  get count(): number {
    return this.held.length;
  }

  schedule(run: () => void): void {
    this.held.push(run);
  }

  /** Runs the held callbacks. */
  run(): void {
    const runs = this.held;
    this.held = [];
    for (const run of runs) {
      run();
    }
  }
}

/** A Ticker from an injector whose scheduler is `scheduler`. */
function ticker(scheduler: Held): Ticker {
  const { injector } = Injector.create({
    providers: [Ticker, provide(TICK_SCHEDULER, { useValue: scheduler })],
  });
  return runInInjectionContext(injector, () => inject(Ticker));
}

describe("Ticker", () => {
  test("asks the scheduler for one tick however many requests come in", () => {
    const scheduler = new Held();
    const ticks = ticker(scheduler);
    let ran = 0;
    ticks.onTick(() => ran++);
    ticks.requestTick();
    ticks.requestTick();
    expect(scheduler.count)
      .toBe(1);
    scheduler.run();
    expect(ran)
      .toBe(1);
  });

  test("a request made during a tick is covered by it; a later one asks for a new tick", () => {
    const scheduler = new Held();
    const ticks = ticker(scheduler);
    let ran = 0;
    ticks.onTick(() => {
      ran++;
      ticks.requestTick(); // during the tick: no new one
    });
    ticks.requestTick();
    scheduler.run();
    expect(ran)
      .toBe(1);
    expect(scheduler.count)
      .toBe(0);
    ticks.requestTick();
    scheduler.run();
    expect(ran)
      .toBe(2);
  });

  test("without a registered tick, a request does nothing", () => {
    const scheduler = new Held();
    const ticks = ticker(scheduler);
    ticks.requestTick();
    expect(() => scheduler.run()).not.toThrow();
  });
});

/** A scheduler that records the options of each request, and holds its runs. */
class Recording implements TickScheduler {
  readonly requests: (TickOptions | undefined)[] = [];
  private held: (() => void)[] = [];

  schedule(run: () => void, options?: TickOptions): void {
    this.requests.push(options);
    this.held.push(run);
  }

  /** Runs the held callbacks. */
  run(): void {
    const runs = this.held;
    this.held = [];
    for (const run of runs) {
      run();
    }
  }
}

describe("Ticker render requests", () => {
  /** A Ticker over `scheduler`, with a tick that runs `during` on its first run. */
  function rendering(scheduler: Recording, during: () => void): Ticker {
    const { injector } = Injector.create({
      providers: [Ticker, provide(TICK_SCHEDULER, { useValue: scheduler })],
    });
    const ticks = runInInjectionContext(injector, () => inject(Ticker));
    let runs = 0;
    ticks.onTick(() => {
      runs++;
      if (runs === 1) {
        during();
      }
    });
    return ticks;
  }

  test("a request from outside a tick is not a render request", () => {
    const scheduler = new Recording();
    const ticks = rendering(scheduler, () => {});
    ticks.requestTick();
    expect(scheduler.requests[0]?.fromRender)
      .toBe(false);
  });

  test("a request made in the microtask after a tick is a render request", async () => {
    const scheduler = new Recording();
    const ticks = rendering(scheduler, () => queueMicrotask(() => ticks.requestTick()));
    ticks.requestTick();
    scheduler.run();
    await Promise.resolve();
    expect(scheduler.requests[1]?.fromRender)
      .toBe(true);
  });

  test("the render window closes after the microtask, so a later request is not one", async () => {
    const scheduler = new Recording();
    const ticks = rendering(scheduler, () => {});
    ticks.requestTick();
    scheduler.run();
    await Promise.resolve();
    ticks.requestTick();
    expect(scheduler.requests[1]?.fromRender)
      .toBe(false);
  });
});
