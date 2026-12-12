import { ElementScope } from "../factories/element-scope.ts";
import { parseNodes } from "../test-support.ts";
import { tick } from "../test-support.ts";
import { ViewQueries } from "../runtime/view-queries.ts";
import { describe, expect, test, vi } from "vitest";
import { inject, Injector, provide, runInInjectionContext } from "../../../di/index.ts";
import { signal } from "../../../signals/index.ts";
import { DomRenderer } from "../renderer.ts";
import { compileTemplate as compileTemplateEither } from "../template/compile.ts";
import { valueOrThrow } from "@tinker/functional";

const compileTemplate = (...args: Parameters<typeof compileTemplateEither>) =>
  valueOrThrow(compileTemplateEither(...args));
import { BindingFactory } from "../runtime/text-binding.ts";
import { RENDERER } from "../tokens.ts";
import { ElementContexts } from "../runtime/element-contexts.ts";
import type { ComponentFactory } from "./component-factory.ts";
import { DirectiveFactory } from "./directive-factory.ts";
import { TemplateBuilder, TemplateBuilderFactory } from "./template-builder.ts";
import { ChangeDetection } from "../runtime/change-detection.ts";
import { Ticker } from "../runtime/ticker.ts";
import { EffectScheduler } from "../runtime/schedulers/effect-scheduler.ts";
import { TaskQueue } from "../runtime/schedulers/task-queue.ts";
import { ViewScheduler } from "../runtime/schedulers/view-scheduler.ts";
import { RenderHookRegistry } from "../runtime/render-hook-registry.ts";
import { EmbeddedViewFactory } from "./embedded-view-factory.ts";
import { DEV_MODE } from "../tokens.ts";
import { TICK_SCHEDULER } from "../tokens.ts";
import { FrameTickScheduler } from "../runtime/tick-scheduler.ts";

/** A TemplateBuilderFactory created the way the engine creates it: through an injector. */
function builderFactory(renderer = new DomRenderer(document)): TemplateBuilderFactory {
  const { injector } = Injector.create({
    providers: [
      provide(RENDERER, { useValue: renderer }),
      provide(DEV_MODE, { useValue: false }),
      BindingFactory,
      ElementContexts,
      DirectiveFactory,
      ElementScope,
      TemplateBuilderFactory,
      EmbeddedViewFactory,
      ChangeDetection,
      Ticker,
      provide(TICK_SCHEDULER, { useClass: FrameTickScheduler }),
      TaskQueue,
      EffectScheduler,
      ViewScheduler,
      RenderHookRegistry,
    ],
  });
  return runInInjectionContext(injector, () => inject(TemplateBuilderFactory));
}

/** For templates without components: creating one would be a bug in the test. */
const noComponents = {
  create() {
    throw new Error("these templates have no components");
  },
} as unknown as ComponentFactory;

/** Build `source` for `component`, inside a <div> to read the result. */
function build(source: string, component: object) {
  const template = builderFactory()
    .create(component, noComponents, new ViewQueries());
  const root = document.createElement("div");
  root.append(...template.build(compileTemplate(parseNodes(source))));
  return { template, root };
}

describe("TemplateBuilder", () => {
  test("builds elements, attributes and static text", () => {
    const { root } = build(`<p class="x">hi <b>there</b></p>`, {});
    expect(root.innerHTML)
      .toBe(`<p class="x">hi <b>there</b></p>`);
  });

  test("{{ }} texts start empty and are filled by update, at any depth", () => {
    const count = signal(1);
    const { template, root } = build("<p>{{ count() }}<b>{{ count() }}</b></p>{{ count() }}", { count });
    expect(root.textContent)
      .toBe("");
    template.update();
    expect(root.textContent)
      .toBe("111");
    count.set(2);
    template.update();
    expect(root.textContent)
      .toBe("222");
  });

  test("update with no bindings does nothing", () => {
    const { template, root } = build("<p>static</p>", {});
    template.update();
    expect(root.innerHTML)
      .toBe("<p>static</p>");
  });

  test("rejects attribute bindings, which are not supported yet", () => {
    expect(() => build(`<button [a.b.c]="c">go</button>`, {}))
      .toThrow(
        `Bindings are not supported yet: "[a.b.c]" on <button>`,
      );
    expect(() => build(`<p [a.b.c]="c">x</p>`, {}))
      .toThrow(`"[a.b.c]" on <p>`);
  });
});

describe("TemplateBuilderFactory", () => {
  test("creates builders that use the app's renderer", async () => {
    const renderer = new DomRenderer(document);
    const createText = vi.spyOn(renderer, "createText");
    const builder = builderFactory(renderer)
      .create({ name: "Ada" }, noComponents, new ViewQueries());

    await tick();

    expect(builder)
      .toBeInstanceOf(TemplateBuilder);
    const [text] = builder.build(compileTemplate([{ kind: "text", value: "Hi {{ name }}" }]));
    builder.update();
    expect(text!.textContent)
      .toBe("Hi Ada");
    expect(createText)
      .toHaveBeenCalled();
  });
});
