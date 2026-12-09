import { describe, expect, test } from "vitest";
import { inject, Injector, provide, runInInjectionContext } from "../../../di/index.ts";
import { TICK_SCHEDULER } from "../tokens.ts";
import type { TickScheduler } from "./tick-scheduler.ts";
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
