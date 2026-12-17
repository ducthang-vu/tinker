import { describe, expect, test } from "vitest";
import { Computed } from "../computed.ts";
import { UntrackedInComputedError } from "../errors.ts";
import { Signal } from "../signal.ts";
import type { Consumer } from "../types.ts";
import { activeConsumer, tracked, untracked } from "./active-consumer.ts";

const fakeConsumer = (): Consumer => ({
  allowWrites: true,
  addDependency() {},
  markDirty() {},
});

describe("activeConsumer", () => {
  test("is null when nothing is reading", () => {
    expect(activeConsumer.get())
      .toBe(null);
  });
});

describe("@tracked", () => {
  class Probe implements Consumer {
    allowWrites = true;
    seen: Consumer | null = null;
    addDependency() {}
    markDirty() {}

    @tracked
    run(fail: boolean): string {
      this.seen = activeConsumer.get();
      if (fail) throw new Error("boom");
      return "done";
    }
  }

  test("makes `this` the active consumer and passes arguments and result through", () => {
    const probe = new Probe();
    expect(probe.run(false))
      .toBe("done");
    expect(probe.seen)
      .toBe(probe);
    expect(activeConsumer.get())
      .toBe(null);
  });

  test("restores the previous consumer even when the method throws", () => {
    const outer = fakeConsumer();
    activeConsumer.set(outer);
    try {
      expect(() => new Probe()
        .run(true))
        .toThrow("boom");
      expect(activeConsumer.get())
        .toBe(outer);
    } finally {
      activeConsumer.set(null);
    }
  });
});

describe("untracked", () => {
  test("returns the result and works outside any consumer", () => {
    expect(untracked(() => 42))
      .toBe(42);
  });

  test("inside a computed, throws instead of hiding a read the computed would miss", () => {
    const a = new Signal(1);
    const c = new Computed(() => untracked(() => a.get()) + 1);
    expect(() => c.get())
      .toThrow(UntrackedInComputedError);
    expect(activeConsumer.get())
      .toBe(null);
  });

  test("outside a computed, reads inside are not dependencies of the surrounding watch", () => {
    const a = new Signal(1);
    const deps: unknown[] = [];
    const watcher: Consumer = {
      allowWrites: true,
      addDependency(producer) {
        deps.push(producer);
      },
      markDirty() {},
    };
    activeConsumer.set(watcher);
    try {
      expect(untracked(() => a.get()))
        .toBe(1);
    } finally {
      activeConsumer.set(null);
    }
    expect(deps)
      .toEqual([]);
  });

  test("restores the active consumer, even when fn throws", () => {
    const outer = fakeConsumer();
    activeConsumer.set(outer);
    try {
      expect(() =>
        untracked(() => {
          expect(activeConsumer.get())
            .toBe(null);
          throw new Error("x");
        }),
      )
        .toThrow("x");
      expect(activeConsumer.get())
        .toBe(outer);
    } finally {
      activeConsumer.set(null);
    }
  });
});
