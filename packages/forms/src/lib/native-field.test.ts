import { afterEach, describe, expect, test } from "vitest";
import { Component, signal } from "@tinker/core";
import { Engine } from "@tinker/core/testing";
import { fromNullable, getOrThrow, subscribe, valueOrThrow } from "@tinker/functional";
import { disabled, form, type FormRule, required } from "./form.ts";
import { FormField } from "./field.ts";
import { NativeField } from "./native-field.ts";
import { path } from "@tinker/functional";

afterEach(() => {
  document.body.innerHTML = "";
});

interface Signup {
  readonly name: string;
  readonly subscribed: boolean;
  readonly bio: string;
  readonly age: number;
}

const p = path<Signup>();

/** Renders `template` for a signup form with the rules given, and returns the test's parts. */
const render = (template: string, rules: readonly FormRule<Signup>[] = []) => {
  @Component({ selector: "tk-signup", template, imports: [FormField, NativeField] })
  class SignupView {
    readonly model = signal<Signup>({ name: "Ada", subscribed: false, bio: "hi", age: 36 });
    readonly f = form(this.model, rules);
  }
  const host = document.createElement("div");
  document.body.appendChild(host);
  const engine = Engine.create();
  const ref = valueOrThrow(engine.bootstrap(SignupView, host));
  const element = (selector: string) => getOrThrow(
    fromNullable(host.querySelector(selector)),
    () => new Error(`no ${selector}`),
  );
  return { ref, engine, element };
};

/** The user types `text` into a control, which fires its input event. */
const type = (control: HTMLInputElement | HTMLTextAreaElement, text: string): void => {
  control.value = text;
  control.dispatchEvent(new Event("input"));
};

describe("NativeField on a text input", () => {
  test("shows the form's value when the form is made", () => {
    const { engine, element } = render(`<input [field]="f.name">`);
    engine.flush();
    expect((element("input") as HTMLInputElement).value)
      .toBe("Ada");
  });

  test("the user's typing goes into the form", () => {
    const { ref, engine, element } = render(`<input [field]="f.name">`);
    engine.flush();
    type(element("input") as HTMLInputElement, "Bo");
    engine.flush();
    expect(ref.instance.model().name)
      .toBe("Bo");
  });

  test("a change to the form shows in the control", () => {
    const { ref, engine, element } = render(`<input [field]="f.name">`);
    engine.flush();
    ref.instance.model.set({ name: "Cy", subscribed: false, bio: "hi", age: 36 });
    engine.flush();
    expect((element("input") as HTMLInputElement).value)
      .toBe("Cy");
  });

  test("a disabled node disables the control", () => {
    const { engine, element } = render(`<input [field]="f.name">`, [disabled(p.name)]);
    engine.flush();
    expect((element("input") as HTMLInputElement).disabled)
      .toBe(true);
  });
});

describe("NativeField on a textarea and a checkbox", () => {
  test("a textarea shows and sets its text", () => {
    const { ref, engine, element } = render(`<textarea [field]="f.bio"></textarea>`);
    engine.flush();
    expect((element("textarea") as HTMLTextAreaElement).value)
      .toBe("hi");
    type(element("textarea") as HTMLTextAreaElement, "hello");
    engine.flush();
    expect(ref.instance.model().bio)
      .toBe("hello");
  });

  test("a checkbox shows and sets its checked state", () => {
    const { ref, engine, element } = render(`<input type="checkbox" [field]="f.subscribed">`);
    engine.flush();
    const box = element("input") as HTMLInputElement;
    expect(box.checked)
      .toBe(false);
    box.checked = true;
    box.dispatchEvent(new Event("change"));
    engine.flush();
    expect(ref.instance.model().subscribed)
      .toBe(true);
    ref.instance.model.update((signup) => ({ ...signup, subscribed: false }));
    engine.flush();
    expect(box.checked)
      .toBe(false);
  });
});

describe("NativeField on a number input", () => {
  test("shows the number, and sets the user's number as a number", () => {
    const { ref, engine, element } = render(`<input type="number" [field]="f.age">`);
    engine.flush();
    const control = element("input") as HTMLInputElement;
    expect(control.value)
      .toBe("36");
    control.value = "40";
    control.dispatchEvent(new Event("input"));
    engine.flush();
    expect(ref.instance.model().age)
      .toBe(40);
  });
});

describe("NativeField state", () => {
  const nativeOf = (engine: ReturnType<typeof Engine.create>, element: Element): NativeField => {
    const context = getOrThrow(engine.getContext(element), () => new Error("no context"));
    return context.directives.find((d) => d instanceof NativeField) as NativeField;
  };

  test("leaving the control makes the form's node touched, and the host shows it", () => {
    const { engine, element } = render(`<input [field]="f.name">`);
    engine.flush();
    const host = nativeOf(engine, element("input"));
    expect(host.touched())
      .toBe(false);
    element("input")
      .dispatchEvent(new Event("blur"));
    engine.flush();
    expect(host.touched())
      .toBe(true);
  });

  test("the user's change makes the control not pristine, and stays so when put back", () => {
    const { engine, element } = render(`<input [field]="f.name">`);
    engine.flush();
    const host = nativeOf(engine, element("input"));
    expect(host.pristine())
      .toBe(true);
    type(element("input") as HTMLInputElement, "Bo");
    engine.flush();
    expect(host.pristine())
      .toBe(false);
    type(element("input") as HTMLInputElement, "Ada");
    engine.flush();
    expect(host.pristine())
      .toBe(false);
  });

  test("a change made in code does not make the control not pristine", () => {
    const { ref, engine, element } = render(`<input [field]="f.name">`);
    engine.flush();
    const host = nativeOf(engine, element("input"));
    ref.instance.model.set({ name: "Cy", subscribed: false, bio: "hi", age: 36 });
    engine.flush();
    expect((element("input") as HTMLInputElement).value)
      .toBe("Cy");
    expect(host.pristine())
      .toBe(true);
  });

  test("the form's disabled state reaches the host's signal", () => {
    const { engine, element } = render(`<input [field]="f.name">`, [disabled(p.name)]);
    engine.flush();
    expect(nativeOf(engine, element("input"))
      .disabled())
      .toBe(true);
  });

  test("the host's setters change its signals", () => {
    const { engine, element } = render(`<input [field]="f.name">`);
    engine.flush();
    const host = nativeOf(engine, element("input"));
    host.setTouched(true);
    host.setPristine(false);
    expect(host.touched())
      .toBe(true);
    expect(host.pristine())
      .toBe(false);
  });
});

describe("NativeField on a number input: the value is always a number", () => {
  test("a string from the form is converted, and shown as the number", () => {
    const { ref, engine, element } = render(`<input type="number" [field]="f.age">`);
    engine.flush();
    ref.instance.model.set({ name: "Ada", subscribed: false, bio: "hi", age: "41" as unknown as number });
    engine.flush();
    expect((element("input") as HTMLInputElement).value)
      .toBe("41");
    expect(ref.instance.model().age)
      .toBe(41);
  });

  test("an empty value is not a number: the control is left empty", () => {
    const { ref, engine, element } = render(`<input type="number" [field]="f.age">`);
    engine.flush();
    ref.instance.model.set({ name: "Ada", subscribed: false, bio: "hi", age: "" as unknown as number });
    engine.flush();
    expect((element("input") as HTMLInputElement).value)
      .toBe("");
    expect(Number.isNaN(ref.instance.model().age))
      .toBe(true);
  });
});

describe("NativeField errors: the control is invalid while the field has errors", () => {
  const nativeOf = (engine: ReturnType<typeof Engine.create>, element: Element): NativeField => {
    const context = getOrThrow(engine.getContext(element), () => new Error("no context"));
    return context.directives.find((d) => d instanceof NativeField) as NativeField;
  };

  test("a missing required value makes the control invalid, with the error's message", () => {
    const { ref, engine, element } = render(`<input [field]="f.name">`, [required(p.name)]);
    ref.instance.model.set({ name: "", subscribed: false, bio: "hi", age: 36 });
    engine.flush();
    const control = element("input") as HTMLInputElement;
    expect(control.validity.customError)
      .toBe(true);
    expect(control.validationMessage)
      .toBe("required");
    expect(control.getAttribute("aria-invalid"))
      .toBe("true");
  });

  test("a valid value clears the error", () => {
    const { ref, engine, element } = render(`<input [field]="f.name">`, [required(p.name)]);
    ref.instance.model.set({ name: "", subscribed: false, bio: "hi", age: 36 });
    engine.flush();
    ref.instance.model.set({ name: "Ada", subscribed: false, bio: "hi", age: 36 });
    engine.flush();
    const control = element("input") as HTMLInputElement;
    expect(control.validity.valid)
      .toBe(true);
    expect(control.hasAttribute("aria-invalid"))
      .toBe(false);
  });

  test("an error's message is the message the browser shows", () => {
    const { engine, element } = render(`<input [field]="f.name">`);
    engine.flush();
    const control = element("input") as HTMLInputElement;
    nativeOf(engine, control)
      .setErrors([{ kind: "taken", message: "Already taken" }]);
    expect(control.validationMessage)
      .toBe("Already taken");
  });
});

describe("NativeField events: the source is the user's", () => {
  test("typing is a valueChanged event with source ui, and leaving the control is a touched event with source ui", () => {
    const { ref, engine, element } = render(`<input [field]="f.name">`);
    engine.flush();
    const seen: unknown[] = [];
    subscribe(ref.instance.f.name().events, {
      next: (item) => seen.push(valueOrThrow(item as never)),
    });
    type(element("input") as HTMLInputElement, "Bo");
    engine.flush();
    element("input")
      .dispatchEvent(new Event("blur"));
    expect(seen)
      .toEqual([
        { kind: "valueChanged", field: ref.instance.f.name, source: "ui", payload: { value: "Bo" } },
        { kind: "touched", field: ref.instance.f.name, source: "ui", payload: undefined },
      ]);
  });

  test("a value the app sets is a valueChanged event with source programmatic", () => {
    const { ref, engine } = render(`<input [field]="f.name">`);
    engine.flush();
    const seen: unknown[] = [];
    subscribe(ref.instance.f.name().events, {
      next: (item) => seen.push(valueOrThrow(item as never)),
    });
    ref.instance.model.set({ name: "Cy", subscribed: false, bio: "hi", age: 36 });
    engine.flush();
    expect(seen)
      .toEqual([{ kind: "valueChanged", field: ref.instance.f.name, source: "programmatic", payload: { value: "Cy" } }]);
  });
});
