import { tick } from "../test-support.ts";
import { describe, expect, test, vi } from "vitest";
import { inject, Injector, runInInjectionContext, provide } from "../../../di/index.ts";
import { signal, watch } from "../../../signals/index.ts";
import { ChangeDetection, ChangeDetectionLoopError } from "./change-detection.ts";
import { RenderHookRegistry } from "./render-hook-registry.ts";
import { EffectScheduler } from "./schedulers/effect-scheduler.ts";
import { TaskQueue } from "./schedulers/task-queue.ts";
import { Ticker } from "./ticker.ts";
import { type ViewNode, ViewScheduler } from "./schedulers/view-scheduler.ts";
import { DEV_MODE, TICK_SCHEDULER } from "../tokens.ts";
import { FrameTickScheduler } from "./tick-scheduler.ts";

/** Change detection, a log, and helpers queuing named work in each phase. */
function setup() {
  const { injector } = Injector.create({
    providers: [
      Ticker,
      provide(TICK_SCHEDULER, { useClass: FrameTickScheduler }),
      TaskQueue,
      EffectScheduler,
      ViewScheduler,
      RenderHookRegistry,
      ChangeDetection,
    ],
  });
  const changeDetection = runInInjectionContext(injector, () => inject(ChangeDetection));
  const log: string[] = [];
  const queue = (phase: "effects" | "views") => (label: string, work: () => void = () => {}) =>
    changeDetection[phase].schedule({
      run() {
        log.push(`${phase}:${label}`);
        work();
      },
    });
  return { changeDetection, log, effect: queue("effects"), view: queue("views") };
}

describe("ChangeDetection", () => {
  test("drains one scheduler per phase, injected", () => {
    const { changeDetection } = setup();
    expect(changeDetection.effects)
      .toBeInstanceOf(EffectScheduler);
    expect(changeDetection.views)
      .toBeInstanceOf(ViewScheduler);
  });

  test("a tick runs the effects first, then the views", () => {
    const { changeDetection, log, effect, view } = setup();
    view("render");
    effect("effect");
    changeDetection.tick();
    expect(log)
      .toEqual(["effects:effect", "views:render"]);
  });

  test("the effects settle before any view renders", () => {
    const { changeDetection, log, effect, view } = setup();
    view("render");
    effect("1", () => effect("2", () => effect("3")));
    changeDetection.tick();
    expect(log)
      .toEqual(["effects:1", "effects:2", "effects:3", "views:render"]);
  });

  test("a view never renders while a view above it is queued, in any round", () => {
    const { changeDetection } = setup();
    const log: string[] = [];
    const parent: ViewNode = {};
    const child: ViewNode = { owner: parent };
    const grandchild: ViewNode = { owner: child };
    const named = (name: string, work: () => void = () => {}) => ({
      run() {
        log.push(name);
        work();
      },
    });
    // An effect chain ends by queuing the parent, which queues its child: the
    // grandchild, queued first, waits for both.
    changeDetection.views.schedule(named("grandchild"), grandchild);
    changeDetection.effects.schedule(named("effect 1", () => changeDetection.effects.schedule(
      named("effect 2", () => changeDetection.views.schedule(
        named("parent", () => changeDetection.views.schedule(named("child"), child)),
        parent,
      )),
    )));
    changeDetection.tick();
    expect(log)
      .toEqual(["effect 1", "effect 2", "parent", "child", "grandchild"]);
  });

  test("repeats rounds until nothing is queued; an effect queued meanwhile runs before the views waiting", () => {
    const { changeDetection, log, effect, view } = setup();
    effect("1", () => view("1"));
    view("0", () => effect("2", () => view("2")));
    changeDetection.tick();
    expect(log)
      .toEqual(["effects:1", "views:0", "effects:2", "views:1", "views:2"]);
    expect(changeDetection.pending)
      .toBe(0);
  });

  test("runs a tick by itself in a microtask, once for many requests", async () => {
    const { log, view } = setup();
    view("a");
    view("b");
    expect(log)
      .toEqual([]);
    await tick();
    expect(log)
      .toEqual(["views:a", "views:b"]);
    view("c"); // after the tick, a new request
    await tick();
    expect(log)
      .toEqual(["views:a", "views:b", "views:c"]);
  });

  test("work queued during a tick runs in it, without an extra empty tick", async () => {
    const { changeDetection, log, effect, view } = setup();
    const spy = vi.spyOn(changeDetection, "tick");
    view("a", () => effect("b"));
    await tick();
    await tick();
    expect(log)
      .toEqual(["views:a", "effects:b"]);
    expect(spy)
      .toHaveBeenCalledOnce();
  });

  test("every task runs even if some throw; the first error is re-thrown after the tick", () => {
    const { changeDetection, log, effect, view } = setup();
    effect("fails", () => {
      throw new Error("first");
    });
    view("renders", () => view("again"));
    expect(() => changeDetection.tick())
      .toThrow("first");
    expect(log)
      .toEqual(["effects:fails", "views:renders", "views:again"]);
  });

  test("stops an endless loop, drops the queued work, and can tick again", () => {
    const { changeDetection, effect, view } = setup();
    const loop = () => view("loop", () => effect("loop", loop));
    loop();
    expect(() => changeDetection.tick())
      .toThrow(ChangeDetectionLoopError);
    expect(changeDetection.pending)
      .toBe(0);
    expect(() => changeDetection.tick()).not.toThrow();
  });

  test("a tick going down a deep tree is not a loop, whatever its depth", () => {
    const { changeDetection } = setup();
    const log: string[] = [];
    // Each level's view queues an effect and the next level's view: two rounds a level.
    const level = (depth: number, owner?: ViewNode) => {
      const node: ViewNode = { owner };
      changeDetection.views.schedule({
        run() {
          log.push(`view ${depth}`);
          changeDetection.effects.below(node)
            .schedule({ run: () => log.push(`effect ${depth}`) });
          if (depth < 150) {
            level(depth + 1, node);
          }
        },
      }, node);
    };
    level(1);
    expect(() => changeDetection.tick()).not.toThrow();
    expect(log.at(-1))
      .toBe("effect 150");
  });

  test("a loop deep in the tree is still stopped, once the tick goes no deeper", () => {
    const { changeDetection, effect } = setup();
    const parent: ViewNode = {};
    const child: ViewNode = { owner: parent };
    const loop = () => changeDetection.views.schedule({ run: () => effect("loop", loop) }, child);
    changeDetection.views.schedule({ run: loop }, parent);
    expect(() => changeDetection.tick())
      .toThrow(ChangeDetectionLoopError);
  });

  test("a tree that keeps going deeper is stopped too", () => {
    const { changeDetection } = setup();
    const deeper = (owner?: ViewNode) => {
      const node: ViewNode = { owner };
      changeDetection.views.schedule({ run: () => deeper(node) }, node);
    };
    deeper();
    expect(() => changeDetection.tick())
      .toThrow(new ChangeDetectionLoopError(10_000));
    expect(changeDetection.pending)
      .toBe(0);
  });

  test("in development mode, a view updated twice in a tick is warned about on the console", () => {
    const { injector } = Injector.create({
      providers: [
        Ticker,
        provide(TICK_SCHEDULER, { useClass: FrameTickScheduler }),
        provide(DEV_MODE, { useValue: true }),
        TaskQueue,
        EffectScheduler,
        ViewScheduler,
        RenderHookRegistry,
        ChangeDetection,
      ],
    });
    const changeDetection = runInInjectionContext(injector, () => inject(ChangeDetection));
    const warn = vi.spyOn(console, "warn")
      .mockImplementation(() => undefined);
    const node: ViewNode = {};
    changeDetection.views.schedule({
      run() {
        changeDetection.viewUpdated(node, "Twice");
        changeDetection.viewUpdated(node, "Twice");
      },
    }, node);
    changeDetection.tick();
    expect(warn)
      .toHaveBeenCalledWith(expect.stringMatching(/^Twice rendered twice in one tick: /));
    warn.mockRestore();
  });

  test("the loop error explains itself", () => {
    expect(new ChangeDetectionLoopError(100).message)
      .toBe(
        "Change detection did not settle after 100 rounds: an update probably writes a signal "
        + "that something updated in the same tick reads",
      );
  });

  test("with real watches: an effect's write is rendered in the same tick", () => {
    const { changeDetection } = setup();
    const source = signal(1);
    const derived = signal(0);
    const log: string[] = [];
    watch(() => log.push(`view ${derived()}`), changeDetection.views);
    watch(() => derived.set(source() * 10), changeDetection.effects);
    changeDetection.tick();
    source.set(2);
    changeDetection.tick();
    expect(log)
      .toEqual(["view 10", "view 20"]);
  });
});
