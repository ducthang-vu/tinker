import { Left, None, Right, Some, valueOrThrow, type Either, type Maybe } from "@tinker/functional";
import { describe, expect, test } from "vitest";
import { Engine } from "../engine.ts";
import { tick } from "../test-support.ts";
import { signal } from "../../../signals/index.ts";
import { bootstrap } from "../../bootstrap.ts";
import { Component } from "../authoring/decorators.ts";
import { input } from "../authoring/input.ts";

@Component({
  selector: "tk-greeting",
  template: "@let who = name(); @let n = count(); Hi {{ who }} ({{ n }})",
})
class Greeting {
  readonly person = signal("Ana");
  readonly total = signal(2);

  name(): string {
    return this.person();
  }

  count(): number {
    return this.total();
  }
}

@Component({ selector: "tk-callable", template: "@let make = greet; {{ make() }}" })
class Callable {
  greet(): string {
    return "from let";
  }
}

@Component({ selector: "tk-child", template: "{{ text() }}" })
class Child {
  readonly text = input.optional("");
}

@Component({
  selector: "tk-parent",
  template: "@let message = ready(); <tk-child [text]=\"message\"></tk-child>",
  imports: [Child],
})
class Parent {
  ready(): string {
    return "ready";
  }
}

describe("@let template variables", () => {
  test("a declared variable is shown, and follows the signals it reads", async () => {
    const host = document.createElement("section");
    const app = bootstrap(Greeting, { host });
    await tick();
    expect(host.textContent!.trim())
      .toBe("Hi Ana (2)");
    app.root.instance.person.set("Bo");
    app.root.instance.total.set(7);
    await new Promise((resolve) => setTimeout(resolve));
    expect(host.textContent!.trim())
      .toBe("Hi Bo (7)");
    app.destroy();
  });

  test("a variable holding a function is called without a receiver", async () => {
    const host = document.createElement("section");
    bootstrap(Callable, { host });
    await tick();
    expect(host.textContent!.trim())
      .toBe("from let");
  });

  test("a variable is set before a child's input reads it", async () => {
    const host = document.createElement("section");
    bootstrap(Parent, { host });
    await tick();
    expect(host.querySelector("tk-child")!.textContent)
      .toBe("ready");
  });

  test("an invalid expression is a compile error, naming the variable", () => {
    @Component({ selector: "tk-bad", template: "@let x = a.;" })
    class Bad {}
    const engine = Engine.create();

    expect(() => valueOrThrow(engine.bootstrap(Bad, document.createElement("div"))))

      .toThrow("in @let x");
  });

  test("a variable is computed once per change, however many times it is read", async () => {
    let calls = 0;
    @Component({ selector: "tk-shared", template: "@let n = count(); {{ n }} {{ n }}" })
    class Shared {
      readonly total = signal(1);

      count(): number {
        calls += 1;
        return this.total();
      }
    }
    const host = document.createElement("section");
    const app = bootstrap(Shared, { host });
    await tick();
    expect(calls)
      .toBe(1);
    app.root.instance.total.set(2);
    await new Promise((resolve) => setTimeout(resolve));
    expect(calls)
      .toBe(2);
    expect(host.textContent!.trim())
      .toBe("2 2");
    app.destroy();
  });

  test("a variable sees only the variables declared above it", async () => {
    @Component({ selector: "tk-order", template: "@let a = b(); @let b = 'let'; {{ a }}" })
    class Order {
      b(): string {
        return "field";
      }
    }
    const host = document.createElement("section");
    bootstrap(Order, { host });
    await tick();
    expect(host.textContent!.trim())
      .toBe("field");
  });

  test("a variable that refers to its own name reads the field of that name", async () => {
    @Component({ selector: "tk-self", template: "@let title = title; {{ title }}" })
    class Self {
      readonly title = "field";
    }
    const host = document.createElement("section");
    bootstrap(Self, { host });
    await tick();
    expect(host.textContent!.trim())
      .toBe("field");
  });

  test("a pattern destructures the value, and its names follow the signals it reads", async () => {
    @Component({
      selector: "tk-address",
      template: "@let { name, address: { city } } = user(); {{ name }} lives in {{ city }}",
    })
    class Address {
      readonly user = signal({ name: "Ana", address: { city: "Rome" } });
    }
    const host = document.createElement("section");
    const app = bootstrap(Address, { host });
    await tick();
    expect(host.textContent!.trim())
      .toBe("Ana lives in Rome");
    app.root.instance.user.set({ name: "Bo", address: { city: "Oslo" } });
    await new Promise((resolve) => setTimeout(resolve));
    expect(host.textContent!.trim())
      .toBe("Bo lives in Oslo");
    app.destroy();
  });

  test("a name is undefined while the value does not match the pattern", async () => {
    @Component({
      selector: "tk-found",
      template: "@let some(value) = found(); @let ok(n) | error(n) = reply(); {{ value ?? \"nobody\" }}, {{ n }}",
    })
    class Found {
      readonly found = signal<Maybe<string>>(Some.of("Ana"));
      readonly reply = signal<Either<number, string>>(Right.of(2));
    }
    const host = document.createElement("section");
    const app = bootstrap(Found, { host });
    await tick();
    expect(host.textContent!.trim())
      .toBe("Ana, 2");
    app.root.instance.found.set(None.of());
    app.root.instance.reply.set(Left.of("down"));
    await new Promise((resolve) => setTimeout(resolve));
    expect(host.textContent!.trim())
      .toBe("nobody, down");
    app.destroy();
  });

  test("an array pattern binds the items and the rest, and as the whole value", async () => {
    @Component({
      selector: "tk-list",
      template: "@let [first, ...rest] as all = items(); {{ first }} and {{ rest.length }} of {{ all.length }}",
    })
    class List {
      readonly items = signal(["a", "b", "c"]);
    }
    const host = document.createElement("section");
    bootstrap(List, { host });
    await tick();
    expect(host.textContent!.trim())
      .toBe("a and 2 of 3");
  });

  test("a @let with no =, a pattern that binds no name, or a bad pattern is a compile error", () => {
    const engine = Engine.create();
    const compiled = (template: string) => {
      @Component({ selector: "tk-wrong", template })
      class Wrong {}
      return () => valueOrThrow(engine.bootstrap(Wrong, document.createElement("div")));
    };
    expect(compiled("@let total;"))
      .toThrow("@let needs a pattern and a value");
    expect(compiled("@let = 2;"))
      .toThrow("@let needs a pattern and a value");
    expect(compiled("@let x = ;"))
      .toThrow("@let needs a pattern and a value");
    expect(compiled("@let 5 = count();"))
      .toThrow("@let's pattern binds no name, in @let 5");
    expect(compiled("@let a b = 1;"))
      .toThrow("in @let a b");
  });
});
