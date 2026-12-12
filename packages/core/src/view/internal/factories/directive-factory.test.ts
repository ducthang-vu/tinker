import { ElementScope } from "../factories/element-scope.ts";
import { tick } from "../test-support.ts";
import { describe, expect, test } from "vitest";
import { Injectable, inject, Injector, provide, runInInjectionContext } from "../../../di/index.ts";
import { signal } from "../../../signals/index.ts";
import { Effects } from "../authoring/effects.ts";
import { RenderHookRegistry } from "../runtime/render-hook-registry.ts";
import { ChangeDetection } from "../runtime/change-detection.ts";
import { EffectScheduler } from "../runtime/schedulers/effect-scheduler.ts";
import { TaskQueue } from "../runtime/schedulers/task-queue.ts";
import { ViewScheduler } from "../runtime/schedulers/view-scheduler.ts";
import { Ticker } from "../runtime/ticker.ts";
import { Component, Directive } from "../authoring/decorators.ts";
import { ElementContexts } from "../runtime/element-contexts.ts";
import { input } from "../authoring/input.ts";
import { DomRenderer } from "../renderer.ts";
import { RENDERER } from "../tokens.ts";
import { ComponentView } from "../runtime/component-view.ts";
import { BindingFactory } from "../runtime/text-binding.ts";
import { DirectiveFactory } from "./directive-factory.ts";
import { valueOrThrow, Some, None, isNone, getOrElse, map, use } from "@tinker/functional";
import { TICK_SCHEDULER } from "../tokens.ts";
import { FrameTickScheduler } from "../runtime/tick-scheduler.ts";

/** A DirectiveFactory created the way the engine creates it: through an injector. */
function setup() {
  const renderer = new DomRenderer(document);
  const { injector } = Injector.create({
    providers: [
      provide(RENDERER, { useValue: renderer }),
      ElementContexts,
      BindingFactory,
      DirectiveFactory,
      ElementScope,
    ],
  });
  const { factory, contexts } = runInInjectionContext(injector, () => ({
    factory: inject(DirectiveFactory),
    contexts: inject(ElementContexts),
  }));
  const element = document.createElement("button");
  const view = new ComponentView(document.createElement("div"), {}, [], renderer, {});
  return { factory, contexts, element, view };
}

describe("DirectiveFactory", () => {
  test("create makes the instance and registers it in the element's context", async () => {
    @Directive({ selector: "[tooltip]" })
    class Tooltip {}
    const { factory, contexts, element, view } = setup();

    const tooltip = factory.create(Tooltip, element, view);

    await tick();

    expect(tooltip)
      .toBeInstanceOf(Tooltip);
    expect(getOrElse(map(contexts.get(element), (context) => context.directives), undefined))
      .toEqual([tooltip]);
  });

  test("create records the directive's inputs in the view", async () => {
    @Directive({ selector: "[tooltip]" })
    class Tooltip {
      readonly text = input<string>();
    }
    const { factory, element, view } = setup();

    const tooltip = factory.create(Tooltip, element, view);
    use(view.input(tooltip, "text"), { Some: (binding) => binding.bind("hello"), None: () => undefined });

    await tick();

    expect(tooltip.text())
      .toBe("hello");
  });

  test("create applies the host listeners", async () => {
    @Directive({ selector: "[counter]", host: { "(click)": "increment()" } })
    class Counter {
      count = 0;
      increment() {
        this.count++;
      }
    }
    const { factory, element, view } = setup();
    const counter = factory.create(Counter, element, view);
    element.click();
    element.click();
    await tick();
    expect(counter.count)
      .toBe(2);
  });

  test("destroying the view removes the listeners and the directive from the context", async () => {
    @Directive({ selector: "[counter]", host: { "(click)": "increment()" } })
    class Counter {
      count = 0;
      increment() {
        this.count++;
      }
    }
    @Directive({ selector: "[other]" })
    class Other {}
    const { factory, contexts, element, view } = setup();
    const counter = factory.create(Counter, element, view);
    const otherView = new ComponentView(document.createElement("div"), {}, [], new DomRenderer(document), {});
    const other = factory.create(Other, element, otherView);

    view.destroy();
    element.click();

    await tick();

    expect(counter.count)
      .toBe(0);
    expect(getOrElse(map(contexts.get(element), (context) => context.directives), undefined))
      .toEqual([other]);
    otherView.destroy();
    expect(isNone(contexts.get(element)))
      .toBe(true);
  });

  test("several directives on one element", async () => {
    @Directive({ selector: "[a]" })
    class A {}
    @Directive({ selector: "[b]" })
    class B {}
    const { factory, contexts, element, view } = setup();
    const a = factory.create(A, element, view);
    const b = factory.create(B, element, view);
    await tick();
    expect(getOrElse(map(contexts.get(element), (context) => context.directives), undefined))
      .toEqual([a, b]);
  });

  test("components are directives too: their host is read the same way", () => {
    @Component({ selector: "tk-x", template: "", host: { "(click)": "go()" } })
    class X {
      go() {}
    }
    expect(valueOrThrow(setup().factory.metadataOf(X)).host)
      .toEqual({ "(click)": "go()" });
  });

  test("throws for a class that is not a directive", () => {
    class Plain {}
    const { factory, element, view } = setup();
    expect(() => factory.create(Plain, element, view))
      .toThrow(
        "Plain is not a directive: decorate it with @Directive",
      );
  });
});

describe("DirectiveFactory injection context", () => {
  test("creates directives in the engine's injection context: inject() and inject(Effects).create() work", async () => {
    @Injectable()
    class Theme {
      readonly color = signal("red");
    }
    const seen: string[] = [];
    @Directive({ selector: "[tip]" })
    class Tip {
      readonly theme = inject(Theme);
      constructor() {
        inject(Effects)
          .create(() => void seen.push(this.theme.color()));
      }
    }
    const { injector } = Injector.create({
      providers: [
        provide(RENDERER, { useValue: new DomRenderer(document) }),
        ElementContexts,
        BindingFactory,
        DirectiveFactory,
        ElementScope,
        Theme,
        Ticker,
        provide(TICK_SCHEDULER, { useClass: FrameTickScheduler }),
        TaskQueue,
        EffectScheduler,
        ViewScheduler,
        RenderHookRegistry,
        ChangeDetection,
        Effects,
      ],
    });
    const { factory, changeDetection } = runInInjectionContext(injector, () => ({
      factory: inject(DirectiveFactory),
      changeDetection: inject(ChangeDetection),
    }));
    const view = new ComponentView(document.createElement("div"), {}, [], new DomRenderer(document), {});

    const tip = factory.create(Tip, document.createElement("p"), view);
    changeDetection.tick();
    tip.theme.color.set("blue");
    changeDetection.tick();

    await tick();

    expect(seen)
      .toEqual(["red", "blue"]);
  });
});
