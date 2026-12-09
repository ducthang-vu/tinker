// A component is a directive: it sits in its element's injector with the element's directives. So
// a directive on the element can inject it, a component can inject its siblings, and the
// component's `providers` are visible to them. The component is built the first time something
// needs it, and its inputs are set once every instance of the element exists.

import { afterEach, describe, expect, test, vi } from "vitest";
import { tick } from "../test-support.ts";
import { inject, Injectable, InjectionToken, provide } from "../../../di/index.ts";
import { input } from "../authoring/input.ts";
import { bootstrap } from "../../bootstrap.ts";
import { Component, Directive } from "../authoring/decorators.ts";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("a component is a directive on its element", () => {
  test("a directive on the element can inject the component", async () => {
    let injected: unknown = "not run";
    @Component({ selector: "tk-inner", template: "" })
    class Inner {}
    @Directive({ selector: "[sibling]" })
    class Sibling {
      constructor() {
        injected = inject(Inner);
      }
    }
    @Component({ selector: "tk-outer", template: `<tk-inner sibling></tk-inner>`, imports: [Inner, Sibling] })
    class Outer {}
    bootstrap(Outer, { host: document.body });
    await tick();
    expect(injected)
      .toBeInstanceOf(Inner);
  });

  test("the component can still inject the directives on its element", async () => {
    let reached: unknown = "not run";
    @Directive({ selector: "[marker]" })
    class Marker {
      readonly name = "marker";
    }
    @Component({ selector: "tk-inner", template: "" })
    class Inner {
      constructor() {
        reached = inject(Marker).name;
      }
    }
    @Component({ selector: "tk-outer", template: `<tk-inner marker></tk-inner>`, imports: [Inner, Marker] })
    class Outer {}
    bootstrap(Outer, { host: document.body });
    await tick();
    expect(reached)
      .toBe("marker");
  });

  test("the component's providers are visible to a directive on its element", async () => {
    @Injectable()
    class Store {
      readonly label = "from the component's providers";
    }
    let label: unknown = "not run";
    @Component({ selector: "tk-inner", template: "", providers: [Store] })
    class Inner {}
    @Directive({ selector: "[sibling]" })
    class Sibling {
      constructor() {
        label = inject(Store).label;
      }
    }
    @Component({ selector: "tk-outer", template: `<tk-inner sibling></tk-inner>`, imports: [Inner, Sibling] })
    class Outer {}
    bootstrap(Outer, { host: document.body });
    await tick();
    expect(label)
      .toBe("from the component's providers");
  });

  test("where a directive and the component share a token, the component wins", async () => {
    const token = new InjectionToken<string>("shared");
    @Directive({ selector: "[giver]", providers: [provide(token, { useValue: "directive" })] })
    class Giver {}
    @Component({
      selector: "tk-inner",
      template: "",
      providers: [provide(token, { useValue: "component" })],
    })
    class Inner {}
    let got: unknown = "not run";
    @Directive({ selector: "[reader]" })
    class Reader {
      constructor() {
        got = inject(token);
      }
    }
    @Component({
      selector: "tk-outer",
      template: `<tk-inner giver reader></tk-inner>`,
      imports: [Inner, Giver, Reader],
    })
    class Outer {}
    bootstrap(Outer, { host: document.body });
    await tick();
    expect(got)
      .toBe("component");
  });

  test("inputs of the element's directives are set when a directive builds the component early", async () => {
    let inner: Inner | undefined;
    @Component({ selector: "tk-inner", template: "<p>{{ label() }}</p>" })
    class Inner {
      readonly label = input.optional("");
    }
    @Directive({ selector: "[sibling]" })
    class Sibling {
      readonly mark = input.optional(0);
      readonly peer = inject(Inner);
      constructor() {
        inner = this.peer;
      }
    }
    @Component({
      selector: "tk-outer",
      template: `<tk-inner sibling [label]="title" [mark]="count"></tk-inner>`,
      imports: [Inner, Sibling],
    })
    class Outer {
      readonly title = "hello";
      readonly count = 3;
    }
    bootstrap(Outer, { host: document.body });
    await tick();
    expect(inner!.label())
      .toBe("hello");
    expect(document.querySelector("tk-inner p")!.textContent)
      .toBe("hello");
  });

  test("a host directive of the component is on the element: a sibling can inject it", async () => {
    let injected: unknown = "not run";
    @Directive({ selector: "[focusable]" })
    class Focusable {}
    @Component({ selector: "tk-inner", template: "", hostDirectives: [Focusable] })
    class Inner {}
    @Directive({ selector: "[sibling]" })
    class Sibling {
      constructor() {
        injected = inject(Focusable);
      }
    }
    @Component({ selector: "tk-outer", template: `<tk-inner sibling></tk-inner>`, imports: [Inner, Sibling] })
    class Outer {}
    bootstrap(Outer, { host: document.body });
    await tick();
    expect(injected)
      .toBeInstanceOf(Focusable);
  });

  test("the providers of a host directive are visible to a sibling on the element", async () => {
    @Injectable()
    class Store {
      readonly label = "from the host directive's providers";
    }
    @Directive({ selector: "[focusable]", providers: [Store] })
    class Focusable {}
    @Component({ selector: "tk-inner", template: "", hostDirectives: [Focusable] })
    class Inner {}
    let label: unknown = "not run";
    @Directive({ selector: "[sibling]" })
    class Sibling {
      constructor() {
        label = inject(Store).label;
      }
    }
    @Component({ selector: "tk-outer", template: `<tk-inner sibling></tk-inner>`, imports: [Inner, Sibling] })
    class Outer {}
    bootstrap(Outer, { host: document.body });
    await tick();
    expect(label)
      .toBe("from the host directive's providers");
  });

  test("a host directive that is not a directive leaves its component unbuilt, and the parent renders", async () => {
    const errors = vi.spyOn(console, "error")
      .mockImplementation(() => {});
    class NotADirective {}
    @Component({ selector: "tk-inner", template: "<p>inner</p>", hostDirectives: [NotADirective as never] })
    class Inner {}
    @Component({ selector: "tk-outer", template: `<tk-inner></tk-inner><span>after</span>`, imports: [Inner] })
    class Outer {}
    bootstrap(Outer, { host: document.body });
    await tick();
    expect(document.querySelector("span")!.textContent)
      .toBe("after");
    expect(errors)
      .toHaveBeenCalled();
    errors.mockRestore();
  });

  test("a component that fails to build leaves the element's directives in place", async () => {
    const errors = vi.spyOn(console, "error")
      .mockImplementation(() => {});
    let built = false;
    @Component({ selector: "tk-inner", template: "" })
    class Inner {
      constructor() {
        throw new Error("boom");
      }
    }
    @Directive({ selector: "[sibling]" })
    class Sibling {
      constructor() {
        built = true;
      }
    }
    @Component({ selector: "tk-outer", template: `<tk-inner sibling></tk-inner>`, imports: [Inner, Sibling] })
    class Outer {}
    bootstrap(Outer, { host: document.body });
    await tick();
    expect(built)
      .toBe(true);
    expect(errors)
      .toHaveBeenCalled();
    errors.mockRestore();
  });

  test("a component that fails to build throws its error into the directive that asked for it", async () => {
    let caught: unknown;
    @Component({ selector: "tk-inner", template: "" })
    class Inner {
      constructor() {
        throw new Error("boom");
      }
    }
    @Directive({ selector: "[sibling]" })
    class Sibling {
      constructor() {
        try {
          inject(Inner);
        } catch (error) {
          caught = error;
        }
      }
    }
    @Component({ selector: "tk-outer", template: `<tk-inner sibling></tk-inner>`, imports: [Inner, Sibling] })
    class Outer {}
    bootstrap(Outer, { host: document.body });
    await tick();
    expect(String((caught as Error).message))
      .toContain("boom");
  });

  test("a component built by a directive is destroyed with its view", async () => {
    const events: string[] = [];
    @Component({ selector: "tk-inner", template: "" })
    class Inner {
      onDestroy(): void {
        events.push("destroyed");
      }
    }
    @Directive({ selector: "[sibling]" })
    class Sibling {
      constructor() {
        inject(Inner);
      }
    }
    @Component({ selector: "tk-outer", template: `<tk-inner sibling></tk-inner>`, imports: [Inner, Sibling] })
    class Outer {}
    const ref = bootstrap(Outer, { host: document.body });
    await tick();
    expect(events)
      .toEqual([]);
    ref.destroy();
    expect(events)
      .toEqual(["destroyed"]);
  });
});
