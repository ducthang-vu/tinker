import { afterEach, describe, expect, test } from "vitest";
import { inject } from "../../../di/index.ts";
import { signal } from "../../../signals/index.ts";
import { Engine } from "../engine.ts";
import { ChangeDetectionLoopError } from "../runtime/change-detection.ts";
import { Component } from "./decorators.ts";
import { Effects } from "./effects.ts";
import { AfterEachRender, AfterNextRender, RenderHooks } from "./render-hooks.ts";
import { valueOrThrow } from "@tinker/functional";
import { renderComponent, tick } from "../test-support.ts";

afterEach(() => {
  document.body.innerHTML = "";
});

test("RenderHooks only registers: running the hooks is not part of its API", () => {
  @Component({ selector: "tk-a", template: "" })
  class A {
    readonly render = inject(RenderHooks);
  }
  const { render } = valueOrThrow(renderComponent(Engine.create(), A)).instance;
  // Registering, and onDestroy() (called by its injector, which only cancels): nothing runs hooks.
  // The class is wrapped by @final, so its methods are one prototype up: walk the chain.
  const names = new Set<string>();
  for (let proto = Object.getPrototypeOf(render); proto && proto !== Object.prototype;
    proto = Object.getPrototypeOf(proto)) {
    for (const name of Object.getOwnPropertyNames(proto)) {
      names.add(name);
    }
  }
  expect([...names].filter((name) => !["constructor", "track"].includes(name))
    .sort())
    .toEqual(["afterEachRender", "afterNextRender", "onDestroy"]);
  // @ts-expect-error rendered() is not public: only change detection runs the hooks
  expect(render.rendered)
    .toBeUndefined();
});

describe("RenderHooks in change detection", () => {
  /** A component rendering a counter, with its hooks service exposed. */
  function setup() {
    @Component({ selector: "tk-a", template: "<p>{{ count() }}</p>" })
    class A {
      readonly render = inject(RenderHooks);
      readonly count = signal(1);
    }
    const engine = Engine.create();
    const view = valueOrThrow(renderComponent(engine, A));
    engine.flush();
    return { engine, view, component: view.instance };
  }

  test("run after the views rendered, seeing the updated DOM", () => {
    const { engine, view, component } = setup();
    const seen: string[] = [];
    component.render.afterEachRender(() => seen.push(view.host.nativeElement.textContent!));
    component.count.set(2);
    engine.flush();
    component.count.set(3);
    engine.flush();
    expect(seen)
      .toEqual(["2", "3"]);
  });

  test("a new component's first render runs the hooks in the next tick, by itself", async () => {
    const seen: string[] = [];
    @Component({ selector: "tk-b", template: "<p>{{ label }}</p>" })
    class B {
      label = "ready";
      constructor() {
        inject(RenderHooks)
          .afterNextRender(() => seen.push(view.host.nativeElement.textContent!));
      }
    }
    const view = valueOrThrow(renderComponent(Engine.create(), B));
    expect(seen)
      .toEqual([]); // not during create
    await tick();
    expect(seen)
      .toEqual(["ready"]);
  });

  test("a tick that renders nothing runs no hooks", () => {
    const { engine, component } = setup();
    const seen: string[] = [];
    component.render.afterEachRender(() => seen.push("rendered"));
    engine.flush();
    expect(seen)
      .toEqual([]);
  });

  test("afterNextRender at any moment: e.g. after a change in a handler", () => {
    const { engine, view, component } = setup();
    const seen: string[] = [];
    component.count.set(5);
    component.render.afterNextRender(() => seen.push(view.host.nativeElement.textContent!));
    engine.flush();
    component.count.set(6);
    engine.flush();
    expect(seen)
      .toEqual(["5"]);
  });

  test("a hook writing a signal re-renders in the same tick, then hooks run again", () => {
    const { engine, view, component } = setup();
    const seen: string[] = [];
    component.render.afterNextRender(() => component.count.set(100));
    component.render.afterEachRender(() => seen.push(view.host.nativeElement.textContent!));
    component.count.set(2);
    engine.flush();
    expect(view.host.nativeElement.textContent)
      .toBe("100");
    expect(seen)
      .toEqual(["2", "100"]);
  });

  test("hooks run after the effects and views of the round", () => {
    const log: string[] = [];
    @Component({ selector: "tk-a", template: "<p>{{ count() }}</p>" })
    class A {
      readonly count = signal(1);
      constructor() {
        inject(Effects)
          .create(() => void log.push(`effect ${this.count()}`));
        inject(RenderHooks)
          .afterEachRender(() => log.push("rendered"));
      }
    }
    const engine = Engine.create();
    const { instance: component } = valueOrThrow(renderComponent(engine, A));
    engine.flush();
    component.count.set(2);
    engine.flush();
    // First tick: the effect's first run, then the hooks for the first render.
    expect(log)
      .toEqual(["effect 1", "rendered", "effect 2", "rendered"]);
  });

  test("a hook always writing what a view reads is stopped by the loop guard", () => {
    const { engine, component } = setup();
    component.render.afterEachRender(() => component.count.update((n) => n + 1));
    component.count.set(2);
    expect(() => engine.flush())
      .toThrow(ChangeDetectionLoopError);
  });

  test("a flush runs the render hooks after the views have rendered", () => {
    const { engine, component } = setup();
    const log: string[] = [];
    component.render.afterNextRender(() => log.push("hook"));
    component.count.set(2);
    engine.flush();
    log.push("flushed");
    expect(log)
      .toEqual(["hook", "flushed"]);
  });
});

describe("@AfterEachRender() and @AfterNextRender()", () => {
  test("register the methods of each instance, called with the instance as this", () => {
    const log: string[] = [];
    @Component({ selector: "tk-a", template: "<p>{{ count() }}</p>" })
    class A {
      readonly count = signal(1);
      host?: Element;
      @AfterNextRender() attach() {
        log.push(`attach ${this.count()}`);
      }

      @AfterEachRender() resize() {
        log.push(`resize ${this.count()}`);
      }
    }
    const engine = Engine.create();
    const { instance: component } = valueOrThrow(renderComponent(engine, A));
    engine.flush(); // the hooks run for the first render, made during create
    component.count.set(2);
    engine.flush();
    component.count.set(3);
    engine.flush();
    expect(log)
      .toEqual(["resize 1", "attach 1", "resize 2", "resize 3"]);
  });

  test("an instance created outside an injection context cannot have hooks", () => {
    class Plain {
      @AfterEachRender() each() {}
    }
    class Other {
      @AfterNextRender() next() {}
    }
    expect(() => new Plain())
      .toThrow("inject() must be called in an injection context");
    expect(() => new Other())
      .toThrow("inject() must be called in an injection context");
  });
});

describe("RenderHooks lifetime", () => {
  test("onDestroy cancels the hooks still registered; a run next-render hook is forgotten", () => {
    const runs: string[] = [];
    @Component({ selector: "tk-a", template: "<p>{{ count() }}</p>" })
    class A {
      readonly render = inject(RenderHooks);
      readonly count = signal(1);
    }
    const engine = Engine.create();
    const { instance: component } = valueOrThrow(renderComponent(engine, A));
    engine.flush();
    const cancelNext = component.render.afterNextRender(() => runs.push("next"));
    component.render.afterEachRender(() => runs.push("each"));
    component.count.set(2);
    engine.flush();
    cancelNext(); // already ran: nothing left to cancel
    component.render.onDestroy();
    component.count.set(3);
    engine.flush();
    expect(runs)
      .toEqual(["each", "next"]); // each-render hooks first, then next-render ones
  });
});

describe("RenderHooks is final", () => {
  test("a subclass cannot be created", () => {
    class Mine extends RenderHooks {}
    expect(() => new Mine())
      .toThrow("RenderHooks is final: it cannot be subclassed");
  });
});

describe("a render's follow-up write", () => {
  test("a corrected position written in the microtask after a render is on the page before the next task", async () => {
    @Component({ selector: "tk-tip", template: "<p>{{ top() }}</p>" })
    class Tip {
      readonly render = inject(RenderHooks);
      readonly top = signal(0);
    }
    const engine = Engine.create();
    const view = valueOrThrow(renderComponent(engine, Tip));
    engine.flush();
    const component = view.instance;
    // The measurement runs after the render and corrects the position in a microtask, as code
    // that awaits a resolved promise would.
    component.render.afterEachRender(() => {
      if (component.top() === 1) {
        queueMicrotask(() => component.top.set(2));
      }
    });
    const seen: string[] = [];
    component.top.set(1);
    // A timer queued after the write: the page is read when the next task runs, as a paint would.
    setTimeout(() => seen.push(view.host.nativeElement.textContent!));
    await tick();
    expect(seen)
      .toEqual(["2"]);
  });
});
