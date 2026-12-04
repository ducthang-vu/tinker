import { afterEach, describe, expect, test } from "vitest";
import { Component, signal } from "@tinker/core";
import { Engine } from "@tinker/core/testing";
import { fromNullable, getOrThrow, subscribe, valueOrThrow } from "@tinker/functional";
import { form } from "./form.ts";
import { FormField } from "./field.ts";
import { FormRoot } from "./form-root.ts";

afterEach(() => {
  document.body.innerHTML = "";
});

interface Login {
  readonly name: string;
}

/** Renders a `<form>` with a field, and returns the parts of the test. */
const render = () => {
  @Component({
    selector: "tk-login",
    template: `<form form [form]="f"><input [field]="f.name"><button>Save</button></form>`,
    imports: [FormField, FormRoot],
  })
  class LoginView {
    readonly model = signal<Login>({ name: "Ada" });
    readonly f = form(this.model);
  }
  const host = document.createElement("div");
  document.body.appendChild(host);
  const engine = Engine.create();
  const ref = valueOrThrow(engine.bootstrap(LoginView, host));
  engine.flush();
  const element = (selector: string) => getOrThrow(
    fromNullable(host.querySelector(selector)),
    () => new Error(`no ${selector}`),
  );
  return { ref, engine, element };
};

describe("FormRoot", () => {
  test("the form element has no browser validation", () => {
    const { element } = render();
    expect(element("form")
      .hasAttribute("novalidate"))
      .toBe(true);
  });

  test("pressing submit stops the browser's submit, and submits the form", () => {
    const { ref, element } = render();
    const event = new Event("submit", { cancelable: true });
    element("form")
      .dispatchEvent(event);
    expect(event.defaultPrevented)
      .toBe(true);
    expect(ref.instance.f()
      .submitted())
      .toBe(true);
    expect(ref.instance.f.name()
      .touched())
      .toBe(true);
  });

  test("the submit event of the form says the user submitted it", () => {
    const { ref, element } = render();
    const seen: unknown[] = [];
    subscribe(ref.instance.f().events, { next: (item) => seen.push(valueOrThrow(item as never)) });
    element("form")
      .dispatchEvent(new Event("submit", { cancelable: true }));
    expect(seen)
      .toEqual([{ kind: "submitted", source: "ui", payload: { value: { name: "Ada" } } }]);
  });
});
