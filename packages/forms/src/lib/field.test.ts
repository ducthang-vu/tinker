import { afterEach, describe, expect, test } from "vitest";
import { Component, inject, model, provide, signal } from "@tinker/core";
import { Engine } from "@tinker/core/testing";
import { fromNullable, getOrThrow, valueOrThrow } from "@tinker/functional";
import { form } from "./form.ts";
import { FormField } from "./field.ts";
import { type FieldHost, FIELD_HOST } from "./field-host.ts";

afterEach(() => {
  document.body.innerHTML = "";
});

interface Signup {
  readonly name: string;
  readonly address: { readonly city: string };
}

/** Renders `template` for a Signup form, and returns the component and the element `selector`. */
const render = (template: string, selector: string) => {
  @Component({ selector: "tk-signup", template, imports: [FormField] })
  class SignupView {
    readonly model = signal<Signup>({ name: "Ada", address: { city: "Paris" } });
    readonly f = form(this.model);
  }
  const host = document.createElement("div");
  document.body.appendChild(host);
  const engine = Engine.create();
  const ref = valueOrThrow(engine.bootstrap(SignupView, host));
  const element = getOrThrow(
    fromNullable(host.querySelector(selector)),
    () => new Error(`no ${selector}`),
  );
  return { ref, engine, element };
};

describe("FormField", () => {
  test("holds the node it is bound to: the same node of the form's tree", () => {
    const { ref, engine, element } = render(`<input [field]="f.name">`, "input");
    const context = getOrThrow(engine.getContext(element), () => new Error("no context"));
    const directive = context.directives.find((d) => d instanceof FormField) as FormField;
    expect(directive.field())
      .toBe(ref.instance.f.name);
  });

  test("the node it holds is the leaf of the model's name", () => {
    const { ref, engine, element } = render(`<input [field]="f.name">`, "input");
    const context = getOrThrow(engine.getContext(element), () => new Error("no context"));
    const directive = context.directives.find((d) => d instanceof FormField) as FormField;
    expect(String(directive.field()))
      .toBe("field(name)");
    expect(String(ref.instance.f.name))
      .toBe("field(name)");
  });

  test("a nested leaf is held by its own node", () => {
    const { ref, engine, element } = render(`<input [field]="f.address.city">`, "input");
    const context = getOrThrow(engine.getContext(element), () => new Error("no context"));
    const directive = context.directives.find((d) => d instanceof FormField) as FormField;
    expect(directive.field())
      .toBe(ref.instance.f.address.city);
    expect(String(directive.field()))
      .toBe("field(address.city)");
  });
});

/** A custom component that is a field: its value is a model, and it provides itself as the host. */
@Component({
  selector: "tk-rating",
  template: "",
  providers: [provide(FIELD_HOST, { useFactory: () => inject(Rating) })],
})
class Rating implements FieldHost<number> {
  /** Every Rating created, so a test can reach the one it rendered. */
  static readonly created: Rating[] = [];
  readonly value = model(0);

  constructor() {
    Rating.created.push(this);
  }

  setValue(value: number): void {
    this.value.set(value);
  }
}

describe("FormField with a custom component as the host", () => {
  /** Renders a form whose `stars` is the Rating's field, and returns the parts of the test. */
  const renderRating = (stars: number) => {
    Rating.created.length = 0;
    @Component({
      selector: "tk-stars",
      template: `<tk-rating [field]="f.stars"></tk-rating>`,
      imports: [FormField, Rating],
    })
    class StarsView {
      readonly model = signal({ stars });
      readonly f = form(this.model);
    }
    const host = document.createElement("div");
    document.body.appendChild(host);
    const engine = Engine.create();
    const ref = valueOrThrow(engine.bootstrap(StarsView, host));
    return { ref, engine, rating: Rating.created.at(-1)! };
  };

  test("the model's value goes into the component when the form is made", () => {
    const { engine, rating } = renderRating(3);
    engine.flush();
    expect(rating.value())
      .toBe(3);
  });

  test("the component's value goes into the model when the component changes", () => {
    const { ref, engine, rating } = renderRating(3);
    engine.flush();
    rating.value.set(4);
    engine.flush();
    expect(ref.instance.model().stars)
      .toBe(4);
  });

  test("the model's value goes into the component when the model changes", () => {
    const { ref, engine, rating } = renderRating(3);
    engine.flush();
    ref.instance.model.set({ stars: 1 });
    engine.flush();
    expect(rating.value())
      .toBe(1);
  });
});
