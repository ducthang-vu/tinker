import { afterEach, describe, expect, test } from "vitest";
import { Component, signal } from "@tinker/core";
import { Engine } from "@tinker/core/testing";
import { fromNullable, getOrThrow, valueOrThrow } from "@tinker/functional";
import { form } from "./form.ts";
import { FormField } from "./field.ts";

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
