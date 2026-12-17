import { describe, expect, test, vi } from "vitest";
import { inject, Injectable, provide } from "../../di/index.ts";
import { signal } from "../../signals/index.ts";
import { resource } from "../../resource/index.ts";
import { Component } from "./authoring/decorators.ts";
import { input } from "./authoring/input.ts";
import { Effects } from "./authoring/effects.ts";
import { AfterEachRender } from "./authoring/render-hooks.ts";
import { numberAdapter } from "./authoring/input-adapters.ts";
import { Sanitizer } from "./runtime/sanitization.ts";
import { Engine } from "./engine.ts";
import { renderComponent, tick } from "./test-support.ts";
import { DEV_MODE, DEV_WARNING } from "./tokens.ts";
import { valueOrThrow } from "@tinker/functional";

describe("DEV_MODE", () => {
  test("is off without the compiler's build constant, and a provider can set it", () => {
    expect(Engine.create()
      .get(DEV_MODE))
      .toBe(false);
    expect(Engine.create({ providers: [provide(DEV_MODE, { useValue: true })] })
      .get(DEV_MODE))
      .toBe(true);
  });
});

describe("dev-mode checks in templates", () => {
  @Component({
    selector: "tk-checked",
    template: `<p>{{ tittle }}</p><p>{{ total }}</p>@let total = count() * 2;`,
  })
  class Checked {
    readonly title = signal("x");
    readonly count = signal(1);
    total = 0;
  }

  test("in development mode, an unknown name and a @let that hides a member are warned about", () => {
    const warn = vi.spyOn(console, "warn")
      .mockImplementation(() => undefined);
    const engine = Engine.create({ providers: [provide(DEV_MODE, { useValue: true })] });
    valueOrThrow(engine.bootstrap(Checked, document.createElement("section")));
    engine.flush();
    expect(warn)
      .toHaveBeenCalledWith("The template reads \"tittle\", which Checked does not have");
    expect(warn)
      .toHaveBeenCalledWith("@let total hides the Checked member of the same name: the template reads the @let");
    warn.mockRestore();
  });

  test("outside development mode, nothing is warned about", () => {
    const warn = vi.spyOn(console, "warn")
      .mockImplementation(() => undefined);
    const engine = Engine.create();
    valueOrThrow(engine.bootstrap(Checked, document.createElement("section")));
    engine.flush();
    expect(warn)
      .not.toHaveBeenCalled();
    warn.mockRestore();
  });
});

describe("dev-mode warnings for names that shadow another", () => {
  @Component({
    selector: "tk-shadowing",
    template: `@let row = 1;@map rows(); let row { <p>{{ row }}</p> }@map rows(); let title { <p>{{ title }}</p> }`,
  })
  class Shadowing {
    readonly title = signal("x");
    readonly rows = signal([1]);
  }

  test("in development mode, a block's name that hides a @let or a member is warned about", () => {
    const warn = vi.spyOn(console, "warn")
      .mockImplementation(() => undefined);
    const engine = Engine.create({ providers: [provide(DEV_MODE, { useValue: true })] });
    valueOrThrow(engine.bootstrap(Shadowing, document.createElement("section")));
    engine.flush();
    expect(warn)
      .toHaveBeenCalledWith("row shadows a name declared around it: rename one of them");
    expect(warn)
      .toHaveBeenCalledWith("title hides the Shadowing member of the same name");
    warn.mockRestore();
  });

  test("a @with inside another reads its own $value and $error, and is not warned about", () => {
    @Component({
      selector: "tk-nested-with",
      template: `@with (outer) { @loading { @with (inner) { @loading { <p>{{ $value }}</p> } } } }`,
    })
    class NestedWith {
      readonly outer = resource(() => new Promise<number>(() => undefined), { default: 1 });
      readonly inner = resource(() => new Promise<number>(() => undefined), { default: 2 });
    }
    const warn = vi.spyOn(console, "warn")
      .mockImplementation(() => undefined);
    const host = document.createElement("section");
    const engine = Engine.create({ providers: [provide(DEV_MODE, { useValue: true })] });
    valueOrThrow(engine.bootstrap(NestedWith, host));
    engine.flush();
    expect(host.textContent!.trim())
      .toBe("2");
    expect(warn)
      .not.toHaveBeenCalled();
    warn.mockRestore();
  });

  test("outside development mode, a shadowing name is not warned about", () => {
    const warn = vi.spyOn(console, "warn")
      .mockImplementation(() => undefined);
    const engine = Engine.create();
    valueOrThrow(engine.bootstrap(Shadowing, document.createElement("section")));
    engine.flush();
    expect(warn)
      .not.toHaveBeenCalled();
    warn.mockRestore();
  });
});

describe("plain attributes that an adapter cannot read", () => {
  @Component({ selector: "tk-sized", template: "" })
  class Sized {
    readonly size = input.optional(0, { adapter: numberAdapter });
  }
  @Component({ selector: "tk-sized-host", template: `<tk-sized size="abc"></tk-sized>`, imports: [Sized] })
  class SizedHost {}

  test("in development mode, a number input given text that is not a number is warned about", () => {
    const warn = vi.spyOn(console, "warn")
      .mockImplementation(() => undefined);
    const engine = Engine.create({ providers: [provide(DEV_MODE, { useValue: true })] });
    valueOrThrow(engine.bootstrap(SizedHost, document.createElement("section")));
    engine.flush();
    expect(warn)
      .toHaveBeenCalledWith("size=\"abc\" on <tk-sized> is not a number: the input is NaN");
    warn.mockRestore();
  });

  test("outside development mode, nothing is warned about", () => {
    const warn = vi.spyOn(console, "warn")
      .mockImplementation(() => undefined);
    const engine = Engine.create();
    valueOrThrow(engine.bootstrap(SizedHost, document.createElement("section")));
    engine.flush();
    expect(warn)
      .not.toHaveBeenCalled();
    warn.mockRestore();
  });
});

describe("trusted values in development mode", () => {
  @Component({
    selector: "tk-links",
    template: `<a [attr.href]="link"></a><i [style.color]="css"></i><b [attr.title]="plain"></b>`,
  })
  class Links {
    readonly link = inject(Sanitizer)
      .trustUrl("javascript:go()");

    readonly css = inject(Sanitizer)
      .trustStyle("red");

    readonly plain = "ok";
  }

  test("in development mode, an attribute or a style set to a trusted value is warned about", async () => {
    const warn = vi.spyOn(console, "warn")
      .mockImplementation(() => undefined);
    const engine = Engine.create({ providers: [provide(DEV_MODE, { useValue: true })] });
    const view = valueOrThrow(renderComponent(engine, Links));
    await tick();
    expect(warn)
      .toHaveBeenCalledWith("attribute href on <a> holds a trusted value: its checks are bypassed");
    expect(warn)
      .toHaveBeenCalledWith("style color on <i> holds a trusted value: its checks are bypassed");
    expect(warn)
      .not.toHaveBeenCalledWith(expect.stringContaining("title"));
    expect(view.host.nativeElement.querySelector("a")!.getAttribute("href"))
      .toBe("javascript:go()");
    warn.mockRestore();
  });

  test("outside development mode, a trusted value is set and nothing is warned about", async () => {
    const warn = vi.spyOn(console, "warn")
      .mockImplementation(() => undefined);
    const view = valueOrThrow(renderComponent(Engine.create(), Links));
    await tick();
    expect(warn)
      .not.toHaveBeenCalled();
    expect(view.host.nativeElement.querySelector("a")!.getAttribute("href"))
      .toBe("javascript:go()");
    warn.mockRestore();
  });
});

describe("a view rendered twice in a tick", () => {
  @Injectable()
  class Store {
    readonly count = signal(1);
    readonly label = signal("one");
  }

  /** Writes what its parent shows: data flowing up the view tree. */
  @Component({ selector: "tk-writer", template: `<i>{{ value() }}</i>` })
  class Writer {
    readonly value = input.optional(0);
    private readonly store = inject(Store);
    constructor() {
      inject(Effects)
        .create(() => this.store.label.set(`label ${this.value()}`));
    }
  }

  @Component({
    selector: "tk-shows-label",
    providers: [Store],
    imports: [Writer],
    template: `<p>{{ store.label() }}</p><tk-writer [value]="store.count()"></tk-writer>`,
  })
  class ShowsLabel {
    readonly store = inject(Store);
  }

  /** The same, with the label shown in an @if block. */
  @Component({
    selector: "tk-block-label",
    providers: [Store],
    imports: [Writer],
    template: `@if (store.count() > 0) { <p>{{ store.label() }}</p> }<tk-writer [value]="store.count()"></tk-writer>`,
  })
  class BlockLabel {
    readonly store = inject(Store);
  }

  /** Data flowing down only: its child reads what an effect writes from its input. */
  @Component({ selector: "tk-reads-label", template: `<i>{{ store.label() }}</i>` })
  class ReadsLabel {
    readonly store = inject(Store);
  }

  @Component({ selector: "tk-sets-label", imports: [ReadsLabel], template: `<tk-reads-label></tk-reads-label>` })
  class SetsLabel {
    readonly value = input.optional(0);
    private readonly store = inject(Store);
    constructor() {
      inject(Effects)
        .create(() => this.store.label.set(`label ${this.value()}`));
    }
  }

  @Component({
    selector: "tk-flows-down",
    providers: [Store],
    imports: [SetsLabel],
    template: `<p>{{ store.count() }}</p><tk-sets-label [value]="store.count()"></tk-sets-label>`,
  })
  class FlowsDown {
    readonly store = inject(Store);
  }

  /** Measures itself after each render, and shows what it measured. */
  @Component({ selector: "tk-measured", template: `<p>{{ text() }} {{ width() }}</p>` })
  class Measured {
    readonly text = signal("a");
    readonly width = signal(0);
    @AfterEachRender() measure(): void {
      this.width.set(this.text().length);
    }
  }

  /** An engine in development mode, and the warnings it gives. */
  function devEngine(devMode = true) {
    const warnings: string[] = [];
    const engine = Engine.create({
      providers: [
        provide(DEV_MODE, { useValue: devMode }),
        provide(DEV_WARNING, { useValue: (message: string) => warnings.push(message) }),
      ],
    });
    return { engine, warnings };
  }

  const twice = (warnings: readonly string[]) => warnings.filter((message) => message.includes("rendered twice"));

  test("in development mode, a view that a child's effect makes render again is warned about, once", () => {
    const { engine, warnings } = devEngine();
    const view = valueOrThrow(renderComponent(engine, ShowsLabel));
    engine.flush();
    view.instance.store.count.set(2);
    engine.flush();
    expect(view.host.nativeElement.querySelector("p")!.textContent)
      .toBe("label 2");
    view.instance.store.count.set(3);
    engine.flush();
    expect(twice(warnings))
      .toHaveLength(1);
    expect(twice(warnings)[0])
      .toMatch(/^ShowsLabel rendered twice in one tick: /);
  });

  test("a block of a template is named after its component", () => {
    const { engine, warnings } = devEngine();
    const view = valueOrThrow(renderComponent(engine, BlockLabel));
    engine.flush();
    view.instance.store.count.set(2);
    engine.flush();
    expect(twice(warnings))
      .toEqual([expect.stringMatching(/^BlockLabel \(a block of its template\) rendered twice in one tick: /)]);
  });

  test("data flowing down is not warned about", () => {
    const { engine, warnings } = devEngine();
    const view = valueOrThrow(renderComponent(engine, FlowsDown));
    engine.flush();
    view.instance.store.count.set(2);
    engine.flush();
    expect(view.host.nativeElement.querySelector("i")!.textContent)
      .toBe("label 2");
    expect(twice(warnings))
      .toEqual([]);
  });

  test("a render hook's write renders the view again without a warning", () => {
    const { engine, warnings } = devEngine();
    const view = valueOrThrow(renderComponent(engine, Measured));
    engine.flush();
    view.instance.text.set("abc");
    engine.flush();
    expect(view.host.nativeElement.textContent)
      .toBe("abc 3");
    expect(twice(warnings))
      .toEqual([]);
  });

  test("outside development mode, nothing is warned about", () => {
    const { engine, warnings } = devEngine(false);
    const view = valueOrThrow(renderComponent(engine, ShowsLabel));
    engine.flush();
    view.instance.store.count.set(2);
    engine.flush();
    expect(warnings)
      .toEqual([]);
  });
});
