import { inspect } from "node:util";
import { describe, expect, expectTypeOf, test } from "vitest";
import { computed, isSignal, type ReadonlySignal, type Signal, signal } from "@tinker/core";
import { path, subscribe, valueOrThrow } from "@tinker/functional";
import {
  email,
  greaterThan,
  isEqual,
  maxLength,
  minLength,
  regex,
  smaller,
  strictlyGreaterThan,
  strictlySmaller,
  disabled,
  type FieldState,
  type FieldTree,
  form,
  type Form,
  markChanged,
  markTouched,
  required,
  type FormEvent,
  fromUi,
  reset,
  resetState,
  resetValues,
  submit,
} from "./form.ts";

interface Address {
  readonly city: string;
  readonly zip: string;
}
interface Signup {
  readonly name: string;
  readonly company: string;
  readonly vat: string;
  readonly address: Address;
  readonly tags: readonly string[];
  readonly spouse: { readonly first: string } | null;
  readonly id: number;
}

const signup = (): Signup => ({
  name: "",
  company: "",
  vat: "",
  address: { city: "Paris", zip: "75001" },
  tags: [],
  spouse: null,
  id: 7,
});
const p = path<Signup>();

describe("form: the tree", () => {
  test("mirrors the keys of the model, and calling a node gives its state", () => {
    const f = form(signal(signup()));
    expectTypeOf(f)
      .toEqualTypeOf<Form<Signup>>();
    expectTypeOf(f.address.city)
      .toEqualTypeOf<FieldTree<Signup, string>>();
    expectTypeOf(f.address.city())
      .toEqualTypeOf<FieldState<string>>();
    expect(f.address.city()
      .value())
      .toBe("Paris");
  });

  test("the same node is the same object, and so is its state", () => {
    const f = form(signal(signup()));
    expect(f.address.city)
      .toBe(f.address.city);
    expect(f.address.city())
      .toBe(f.address.city());
  });

  test("two forms on the same model have their own nodes", () => {
    const model = signal(signup());
    expect(form(model).name)
      .not.toBe(form(model).name);
  });

  test("stops at a list, a value that may be null, and a leaf", () => {
    const f = form(signal(signup()));
    expectTypeOf(f.tags())
      .toEqualTypeOf<FieldState<readonly string[]>>();
    // Keys a function has (name, length, call…) are on every node's type, so the checks use others.
    // @ts-expect-error a list has no nodes under it
    void f.tags.at;
    // @ts-expect-error a value that may be null has no nodes under it
    void f.spouse.first;
    // @ts-expect-error a string is a leaf
    void f.name.charAt;
  });

  test("keys named like the members of a function or a state are nodes", () => {
    interface Odd {
      readonly name: string;
      readonly length: number;
      readonly value: string;
      readonly disabled: boolean;
      readonly call: string;
    }
    const f = form(signal<Odd>({ name: "n", length: 2, value: "v", disabled: true, call: "c" }));
    expect([
      f.name()
        .value(),
      f.length()
        .value(),
      f.value()
        .value(),
      f.disabled()
        .value(),
      f.call()
        .value(),
    ])
      .toEqual(["n", 2, "v", true, "c"]);
  });

  test("a key named then is not a node, so a promise can hold a form", async () => {
    const f = form(signal({ then: 1, other: 2 }));
    expect((f as unknown as Record<string, unknown>)["then"])
      .toBeUndefined();
    await expect(Promise.resolve(f))
      .resolves.toBe(f);
  });

  test("prints as the route of its node", () => {
    const f = form(signal(signup()));
    expect(String(f))
      .toBe("field()");
    expect(`${f.address.city}`)
      .toBe("field(address.city)");
    expect(inspect(f.address))
      .toBe("field(address)");
  });

  test("reads no symbol key of the model", () => {
    const f = form(signal(signup()));
    expect((f as unknown as Record<symbol, unknown>)[Symbol.iterator])
      .toBeUndefined();
  });
});

describe("form: values", () => {
  test("a node's value is a writable signal on its part of the model", () => {
    const model = signal(signup());
    const f = form(model);
    const city = f.address.city().value;
    expectTypeOf(city)
      .toEqualTypeOf<Signal<string>>();
    expect(isSignal(city))
      .toBe(true);
    city.set("Rome");
    expect(model().address)
      .toEqual({ city: "Rome", zip: "75001" });
  });

  test("the model stays the only state: setting it moves every node", () => {
    const model = signal(signup());
    const f = form(model);
    model.set({ ...signup(), name: "Ada" });
    expect(f.name()
      .value())
      .toBe("Ada");
    expect(f()
      .value())
      .toBe(model());
  });

  test("the root's value is the whole model", () => {
    const model = signal(signup());
    const f = form(model);
    f()
      .value
      .update((s) => ({ ...s, id: 8 }));
    expect(model().id)
      .toBe(8);
  });

  test("a node over a list or a nullable value holds the whole value", () => {
    const model = signal(signup());
    const f = form(model);
    f.tags()
      .value
      .set(["a"]);
    f.spouse()
      .value
      .set({ first: "Bo" });
    expect(model().tags)
      .toEqual(["a"]);
    expect(model().spouse)
      .toEqual({ first: "Bo" });
  });

  test("a node is notified only when its part changes", () => {
    const model = signal(signup());
    const f = form(model);
    let runs = 0;
    const city = computed(() => {
      runs++;
      return f.address.city()
        .value();
    });
    city();
    f.name()
      .value
      .set("Ada");
    city();
    expect(runs)
      .toBe(1);
  });
});

describe("form: disabled", () => {
  test("a node with no rule is enabled", () => {
    const f = form(signal(signup()));
    const state = f.name()
      .disabled;
    expectTypeOf(state)
      .toEqualTypeOf<ReadonlySignal<boolean>>();
    expect(state())
      .toBe(false);
  });

  test("a rule with no condition always disables its node", () => {
    const f = form(signal(signup()), [disabled(p.id)]);
    expect(f.id()
      .disabled())
      .toBe(true);
    expect(f.name()
      .disabled())
      .toBe(false);
  });

  test("a rule reads the whole model, and follows it as it changes", () => {
    const model = signal(signup());
    const f = form(model, [disabled(p.vat, (s) => s.company === "")]);
    const vat = f.vat()
      .disabled;
    expect(vat())
      .toBe(true);
    f.company()
      .value
      .set("Acme");
    expect(vat())
      .toBe(false);
    model.set(signup());
    expect(vat())
      .toBe(true);
  });

  test("a disabled node disables every node under it", () => {
    const model = signal(signup());
    const f = form(model, [disabled(p.address, (s) => s.name === "")]);
    expect(f.address.city()
      .disabled())
      .toBe(true);
    expect(f.address.zip()
      .disabled())
      .toBe(true);
    f.name()
      .value
      .set("Ada");
    expect(f.address.city()
      .disabled())
      .toBe(false);
  });

  test("disabling the root disables the whole form", () => {
    const f = form(signal(signup()), [disabled(p)]);
    expect(f.address.city()
      .disabled())
      .toBe(true);
  });

  test("a node is disabled when any of its rules holds", () => {
    const model = signal(signup());
    const f = form(model, [
      disabled(p.vat, (s) => s.company === ""),
      disabled(p.vat, (s) => s.id < 0),
    ]);
    f.company()
      .value
      .set("Acme");
    expect(f.vat()
      .disabled())
      .toBe(false);
    f.id()
      .value
      .set(-1);
    expect(f.vat()
      .disabled())
      .toBe(true);
  });

  test("a disabled node can still be written: disabled only describes it", () => {
    const model = signal(signup());
    const f = form(model, [disabled(p.id)]);
    f.id()
      .value
      .set(8);
    expect(model().id)
      .toBe(8);
  });
});

describe("form: pristine is sticky, and a change marks the node and the nodes above it", () => {
  interface Person {
    readonly name: string;
    readonly address: { readonly city: string };
  }

  test("a new form is pristine", () => {
    const f = form(signal<Person>({ name: "Ada", address: { city: "Paris" } }));
    expect(f.name()
      .pristine())
      .toBe(true);
    expect(f()
      .pristine())
      .toBe(true);
  });

  test("a change by the user is not undone when the value is put back", () => {
    const f = form(signal<Person>({ name: "Ada", address: { city: "Paris" } }));
    markChanged(f.name);
    f.name()
      .value
      .set("Bo");
    f.name()
      .value
      .set("Ada");
    expect(f.name()
      .pristine())
      .toBe(false);
  });

  test("a group is not pristine once any field under it changed, and so is the root", () => {
    const f = form(signal<Person>({ name: "Ada", address: { city: "Paris" } }));
    markChanged(f.address.city);
    expect(f.address()
      .pristine())
      .toBe(false);
    expect(f()
      .pristine())
      .toBe(false);
    expect(f.name()
      .pristine())
      .toBe(true);
  });

  test("markChanged throws on a value that is not a node of a form", () => {
    expect(() => markChanged({} as FieldTree<unknown, unknown>))
      .toThrow("markChanged: the value is not a node of a form's tree");
  });
});

describe("form: markTouched", () => {
  test("touches the node and every node above it, and no other", () => {
    const f = form(signal({ name: "Ada", address: { city: "Paris", zip: "75001" } }));
    markTouched(f.address.city);
    expect(f.address.city()
      .touched())
      .toBe(true);
    expect(f.address()
      .touched())
      .toBe(true);
    expect(f()
      .touched())
      .toBe(true);
    expect(f.address.zip()
      .touched())
      .toBe(false);
    expect(f.name()
      .touched())
      .toBe(false);
  });

  test("throws on a value that is not a node of a form", () => {
    expect(() => markTouched({} as FieldTree<unknown, unknown>))
      .toThrow("markTouched: the value is not a node of a form's tree");
  });
});

describe("form: required", () => {
  interface Profile {
    readonly name: string;
    readonly tags: readonly string[];
    readonly age: number | null;
    readonly nick?: string | undefined;
    readonly kind: "personal" | "business";
    readonly vat: string;
  }
  const profile = (): Profile => ({ name: "Ada", tags: ["a"], age: 36, kind: "personal", vat: "" });
  const p = path<Profile>();

  test("a non-empty value is valid, with no errors", () => {
    const f = form(signal(profile()), [required(p.name)]);
    expect(f.name()
      .status())
      .toBe("valid");
    expect(f.name()
      .valid())
      .toBe(true);
    expect(f.name()
      .errors())
      .toEqual([]);
  });

  test("an empty string is invalid, with a required error", () => {
    const model = signal(profile());
    const f = form(model, [required(p.name)]);
    model.update((x) => ({ ...x, name: "" }));
    expect(f.name()
      .invalid())
      .toBe(true);
    expect(f.name()
      .status())
      .toBe("invalid");
    expect(f.name()
      .errors())
      .toEqual([{ kind: "required" }]);
  });

  test("null and undefined are missing, an empty list is missing, and other values are not", () => {
    const model = signal(profile());
    const f = form(model, [required(p.age), required(p.nick), required(p.tags)]);
    model.update((x) => ({ ...x, age: null, nick: undefined, tags: [] }));
    expect(f.age()
      .invalid())
      .toBe(true);
    expect(f.nick()
      .invalid())
      .toBe(true);
    expect(f.tags()
      .invalid())
      .toBe(true);
    model.update((x) => ({ ...x, age: 0, nick: "", tags: ["a"] }));
    expect(f.age()
      .valid())
      .toBe(true);
    expect(f.nick()
      .invalid())
      .toBe(true);
    expect(f.tags()
      .valid())
      .toBe(true);
    model.update((x) => ({ ...x, age: 0 }));
    expect(f.age()
      .valid())
      .toBe(true);
  });

  test("a rule with a condition applies only while the condition holds", () => {
    const model = signal(profile());
    const f = form(model, [required(p.vat, (s) => s.kind === "business")]);
    expect(f.vat()
      .valid())
      .toBe(true);
    model.update((x) => ({ ...x, kind: "business" }));
    expect(f.vat()
      .invalid())
      .toBe(true);
    model.update((x) => ({ ...x, vat: "FR1" }));
    expect(f.vat()
      .valid())
      .toBe(true);
  });

  test("a disabled node is not checked, and is valid while disabled", () => {
    const model = signal(profile());
    const f = form(model, [required(p.vat, (s) => s.kind === "business"), disabled(p.vat, (s) => s.kind === "personal")]);
    expect(f.vat()
      .disabled())
      .toBe(true);
    expect(f.vat()
      .valid())
      .toBe(true);
    model.update((x) => ({ ...x, kind: "business" }));
    expect(f.vat()
      .disabled())
      .toBe(false);
    expect(f.vat()
      .invalid())
      .toBe(true);
  });

  test("a node with no rule is valid, whatever its value", () => {
    const f = form(signal(profile()), [required(p.name)]);
    expect(f.tags()
      .valid())
      .toBe(true);
  });
});

describe("form: comparisons of a number or a date", () => {
  interface Trip {
    readonly age: number | null;
    readonly start: Date;
    readonly end: Date;
    readonly kind: "personal" | "business";
  }
  const trip = (): Trip => ({ age: 18, start: new Date(0), end: new Date(1000), kind: "personal" });
  const p = path<Trip>();

  test("greaterThan passes at the bound and above, and fails below it", () => {
    const model = signal(trip());
    const f = form(model, [greaterThan(p.age, 18)]);
    expect(f.age()
      .valid())
      .toBe(true);
    model.update((x) => ({ ...x, age: 17 }));
    expect(f.age()
      .errors())
      .toEqual([{ kind: "greaterThan", bound: 18 }]);
    model.update((x) => ({ ...x, age: 40 }));
    expect(f.age()
      .valid())
      .toBe(true);
  });

  test("strictlyGreaterThan fails at the bound itself", () => {
    const model = signal(trip());
    const f = form(model, [strictlyGreaterThan(p.age, 18)]);
    expect(f.age()
      .invalid())
      .toBe(true);
    model.update((x) => ({ ...x, age: 19 }));
    expect(f.age()
      .valid())
      .toBe(true);
  });

  test("smaller passes at the bound and below, and strictlySmaller fails at the bound", () => {
    const model = signal(trip());
    const f = form(model, [smaller(p.age, 18)]);
    const g = form(model, [strictlySmaller(p.age, 18)]);
    expect(f.age()
      .valid())
      .toBe(true);
    expect(g.age()
      .invalid())
      .toBe(true);
    model.update((x) => ({ ...x, age: 19 }));
    expect(f.age()
      .invalid())
      .toBe(true);
  });

  test("isEqual passes only at the bound", () => {
    const model = signal(trip());
    const f = form(model, [isEqual(p.age, 18)]);
    expect(f.age()
      .valid())
      .toBe(true);
    model.update((x) => ({ ...x, age: 19 }));
    expect(f.age()
      .invalid())
      .toBe(true);
  });

  test("dates compare by their time", () => {
    const model = signal(trip());
    const f = form(model, [greaterThan(p.end, new Date(500)), smaller(p.start, new Date(0))]);
    expect(f.end()
      .valid())
      .toBe(true);
    expect(f.start()
      .valid())
      .toBe(true);
    model.update((x) => ({ ...x, end: new Date(100) }));
    expect(f.end()
      .errors())
      .toEqual([{ kind: "greaterThan", bound: new Date(500) }]);
    const same = form(signal(trip()), [isEqual(p.end, new Date(1000))]);
    expect(same.end()
      .valid())
      .toBe(true);
  });

  test("an empty value is not compared, and `required` reports it", () => {
    const model = signal(trip());
    const f = form(model, [greaterThan(p.age, 18)]);
    model.update((x) => ({ ...x, age: null }));
    expect(f.age()
      .valid())
      .toBe(true);
  });

  test("a comparison applies only while its condition holds, and not on a disabled node", () => {
    const model = signal(trip());
    const f = form(model, [greaterThan(p.age, 18, (x) => x.kind === "business"), disabled(p.age, (x) => x.kind === "personal")]);
    model.update((x) => ({ ...x, age: 5 }));
    expect(f.age()
      .disabled())
      .toBe(true);
    expect(f.age()
      .valid())
      .toBe(true);
    model.update((x) => ({ ...x, kind: "business" }));
    expect(f.age()
      .invalid())
      .toBe(true);
  });
});

describe("form: regex", () => {
  interface Account {
    readonly email: string;
    readonly code: string | null;
    readonly kind: "personal" | "business";
  }
  const account = (): Account => ({ email: "ada@example.com", code: "AB12", kind: "personal" });
  const p = path<Account>();
  const email = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

  test("a text that matches is valid, and one that does not is an error with the pattern", () => {
    const model = signal(account());
    const f = form(model, [regex(p.email, email)]);
    expect(f.email()
      .valid())
      .toBe(true);
    model.update((x) => ({ ...x, email: "ada.example.com" }));
    expect(f.email()
      .errors())
      .toEqual([{ kind: "regex", pattern: email }]);
  });

  test("an empty value is not matched, and a null is not matched either", () => {
    const model = signal(account());
    const f = form(model, [regex(p.code, /^[A-Z]{2}\d{2}$/)]);
    model.update((x) => ({ ...x, code: "" }));
    expect(f.code()
      .valid())
      .toBe(true);
    model.update((x) => ({ ...x, code: null }));
    expect(f.code()
      .valid())
      .toBe(true);
    model.update((x) => ({ ...x, code: "ab1" }));
    expect(f.code()
      .invalid())
      .toBe(true);
  });

  test("a global pattern gives the same answer every time", () => {
    const model = signal(account());
    const f = form(model, [regex(p.email, /ada/g)]);
    expect(f.email()
      .valid())
      .toBe(true);
    expect(f.email()
      .valid())
      .toBe(true);
  });

  test("a rule applies only while its condition holds", () => {
    const model = signal(account());
    const f = form(model, [regex(p.code, /^[A-Z]{2}\d{2}$/, (x) => x.kind === "business")]);
    model.update((x) => ({ ...x, code: "ab1" }));
    expect(f.code()
      .valid())
      .toBe(true);
    model.update((x) => ({ ...x, kind: "business" }));
    expect(f.code()
      .invalid())
      .toBe(true);
  });
});

describe("form: email, minLength and maxLength", () => {
  interface Member {
    readonly mail: string;
    readonly tags: readonly string[];
    readonly roles: ReadonlySet<string>;
    readonly kind: "personal" | "business";
  }
  const member = (): Member => ({ mail: "ada@example.com", tags: ["a", "b"], roles: new Set(["x"]), kind: "personal" });
  const p = path<Member>();

  test("email accepts an address with an @ and a dot after it, and rejects the rest", () => {
    const model = signal(member());
    const f = form(model, [email(p.mail)]);
    expect(f.mail()
      .valid())
      .toBe(true);
    model.update((x) => ({ ...x, mail: "ada@example" }));
    expect(f.mail()
      .errors())
      .toEqual([{ kind: "email", pattern: /^[^@\s]+@[^@\s]+\.[^@\s]+$/ }]);
    model.update((x) => ({ ...x, mail: "" }));
    expect(f.mail()
      .valid())
      .toBe(true);
  });

  test("minLength measures a text by its characters, a list by its items, and a set by its members", () => {
    const model = signal(member());
    const f = form(model, [minLength(p.mail, 5), minLength(p.tags, 2), minLength(p.roles, 2)]);
    expect(f.mail()
      .valid())
      .toBe(true);
    expect(f.tags()
      .valid())
      .toBe(true);
    expect(f.roles()
      .errors())
      .toEqual([{ kind: "minLength", bound: 2 }]);
    model.update((x) => ({ ...x, mail: "ab", tags: ["a"] }));
    expect(f.mail()
      .errors())
      .toEqual([{ kind: "minLength", bound: 5 }]);
    expect(f.tags()
      .errors())
      .toEqual([{ kind: "minLength", bound: 2 }]);
  });

  test("maxLength fails a value over the limit, and accepts one at it", () => {
    const model = signal(member());
    const f = form(model, [maxLength(p.mail, 16), maxLength(p.tags, 2), maxLength(p.roles, 1)]);
    expect(f.mail()
      .valid())
      .toBe(true);
    expect(f.tags()
      .valid())
      .toBe(true);
    model.update((x) => ({ ...x, mail: "ada@example.com!!", tags: ["a", "b", "c"], roles: new Set(["x", "y"]) }));
    expect(f.mail()
      .errors())
      .toEqual([{ kind: "maxLength", bound: 16 }]);
    expect(f.tags()
      .errors())
      .toEqual([{ kind: "maxLength", bound: 2 }]);
    expect(f.roles()
      .errors())
      .toEqual([{ kind: "maxLength", bound: 1 }]);
  });

  test("an empty value is not measured, and a length rule applies only while its condition holds", () => {
    const model = signal(member());
    const f = form(model, [minLength(p.mail, 5, (x) => x.kind === "business")]);
    model.update((x) => ({ ...x, mail: "" }));
    expect(f.mail()
      .valid())
      .toBe(true);
    model.update((x) => ({ ...x, mail: "ab" }));
    expect(f.mail()
      .valid())
      .toBe(true);
    model.update((x) => ({ ...x, kind: "business" }));
    expect(f.mail()
      .invalid())
      .toBe(true);
  });
});

describe("form: submit", () => {
  test("the form is not submitted until submit is called, and then it is, for every node", () => {
    const f = form(signal({ name: "Ada", address: { city: "Paris" } }));
    expect(f()
      .submitted())
      .toBe(false);
    submit(f.name);
    expect(f()
      .submitted())
      .toBe(true);
    expect(f.address.city()
      .submitted())
      .toBe(true);
  });

  test("submit touches every field made so far", () => {
    const f = form(signal({ name: "Ada", address: { city: "Paris" } }));
    f.name();
    f.address.city();
    submit(f);
    expect(f.name()
      .touched())
      .toBe(true);
    expect(f.address.city()
      .touched())
      .toBe(true);
  });

  test("submit throws on a value that is not a node of a form", () => {
    expect(() => submit({} as FieldTree<unknown, unknown>))
      .toThrow("submit: the value is not a node of a form's tree");
  });
});

describe("form: reset", () => {
  interface Form2 {
    readonly name: string;
    readonly address: { readonly city: string };
  }
  const start = (): Form2 => ({ name: "Ada", address: { city: "Paris" } });

  test("resetValues puts a value back to the start, and of the whole form for the root", () => {
    const model = signal(start());
    const f = form(model);
    f.name()
      .value
      .set("Bo");
    f.address.city()
      .value
      .set("Rome");
    resetValues(f.name);
    expect(model().name)
      .toBe("Ada");
    expect(model().address.city)
      .toBe("Rome");
    resetValues(f);
    expect(model())
      .toEqual(start());
  });

  test("resetState clears the flags of every field, and the form's submitted flag", () => {
    const f = form(signal(start()));
    markChanged(f.name);
    markTouched(f.address.city);
    submit(f);
    expect(f.name()
      .pristine())
      .toBe(false);
    resetState(f);
    expect(f.name()
      .pristine())
      .toBe(true);
    expect(f.address.city()
      .touched())
      .toBe(false);
    expect(f()
      .submitted())
      .toBe(false);
    expect(f.name()
      .value())
      .toBe("Ada");
  });

  test("reset does both", () => {
    const model = signal(start());
    const f = form(model);
    markChanged(f.name);
    f.name()
      .value
      .set("Bo");
    submit(f);
    reset(f);
    expect(model().name)
      .toBe("Ada");
    expect(f.name()
      .pristine())
      .toBe(true);
    expect(f()
      .submitted())
      .toBe(false);
  });

  test("the reset functions throw on a value that is not a node of a form", () => {
    expect(() => resetValues({} as FieldTree<unknown, unknown>))
      .toThrow("resetValues: the value is not a node of a form's tree");
    expect(() => resetState({} as FieldTree<unknown, unknown>))
      .toThrow("resetState: the value is not a node of a form's tree");
    expect(() => reset({} as FieldTree<unknown, unknown>))
      .toThrow("reset: the value is not a node of a form's tree");
  });
});

describe("form: a group is invalid when a field under it is", () => {
  const cityOf = (city: string): Signup => ({ ...signup(), address: { city, zip: "75001" } });

  test("a group is invalid while a field under it is, and valid when that field is fixed", () => {
    const model = signal(cityOf(""));
    const f = form(model, [required(p.address.city)]);
    expect(f.address()
      .status())
      .toBe("invalid");
    expect(f.address()
      .valid())
      .toBe(false);
    model.update((x) => ({ ...x, address: { ...x.address, city: "Rome" } }));
    expect(f.address()
      .status())
      .toBe("valid");
    expect(f.address()
      .allErrors())
      .toEqual([]);
  });

  test("the group's allErrors names the field the error is on, and so does the root's", () => {
    const f = form(signal(cityOf("")), [required(p.address.city)]);
    expect(f.address()
      .allErrors())
      .toEqual([{ field: f.address.city, error: { kind: "required" } }]);
    expect(f()
      .allErrors())
      .toEqual([{ field: f.address.city, error: { kind: "required" } }]);
    expect(f()
      .status())
      .toBe("invalid");
  });

  test("a field nobody read yet still makes the form invalid", () => {
    const f = form(signal(cityOf("")), [required(p.address.city)]);
    expect(f()
      .valid())
      .toBe(false);
  });

  test("a disabled field under a group is not checked, so it does not make the group invalid", () => {
    const f = form(signal(cityOf("")), [disabled(p.address.city), required(p.address.city)]);
    expect(f.address()
      .status())
      .toBe("valid");
  });

  test("a disabled group leaves the fields under it out too", () => {
    const f = form(signal(cityOf("")), [disabled(p.address), required(p.address.city)]);
    expect(f()
      .status())
      .toBe("valid");
  });

  test("a group gets a statusChanged event when a field under it becomes invalid", () => {
    const model = signal(cityOf("Rome"));
    const f = form(model, [required(p.address.city)]);
    const seen = listen(f.address().events);
    model.update((x) => ({ ...x, address: { ...x.address, city: "" } }));
    const own = seen.filter((event) => event.kind === "statusChanged" && event.field === f.address);
    expect(own.map((event) => event.kind === "statusChanged" ? event.payload : undefined))
      .toEqual([{ status: "invalid", errors: [] }]);
  });
});

describe("form: disabledChanged names the rule that disabled a node", () => {
  const disabledEvents = (seen: FormEvent<unknown>[]) =>
    seen.filter((event) => event.kind === "disabledChanged");
  const payloadOf = (event: FormEvent<unknown>) =>
    event.kind === "disabledChanged" ? event.payload : undefined;

  test("disabling a group emits on the group and on each node under it, each naming the group", () => {
    const model = signal(signup());
    const f = form(model, [disabled(p.address, (s) => s.company === "x")]);
    // A node exists once the app reads it, as a field does once its element is bound.
    f.address.city();
    const seen = listen(f().events);
    model.update((x) => ({ ...x, company: "x" }));
    const events = disabledEvents(seen);
    expect(events.map((event) => event.field === f.address))
      .toEqual([true, false]);
    expect(events.map(payloadOf))
      .toEqual([
        { disabled: true, by: f.address },
        { disabled: true, by: f.address },
      ]);
  });

  test("a node disabled by its own rule names itself", () => {
    const model = signal(signup());
    const f = form(model, [disabled(p.address.city, (s) => s.company === "x")]);
    const seen = listen(f.address.city().events);
    model.update((x) => ({ ...x, company: "x" }));
    expect(disabledEvents(seen)
      .map(payloadOf))
      .toEqual([{ disabled: true, by: f.address.city }]);
  });

  test("enabling emits disabled false, with no node named", () => {
    const model = signal({ ...signup(), company: "x" });
    const f = form(model, [disabled(p.address, (s) => s.company === "x")]);
    f.address.city();
    const seen = listen(f().events);
    model.update((x) => ({ ...x, company: "" }));
    expect(disabledEvents(seen)
      .map(payloadOf))
      .toEqual([
        { disabled: false, by: undefined },
        { disabled: false, by: undefined },
      ]);
  });

  test("a node that stays disabled emits nothing", () => {
    const model = signal({ ...signup(), company: "x" });
    const f = form(model, [disabled(p.address, (s) => s.company !== "")]);
    const seen = listen(f().events);
    model.update((x) => ({ ...x, company: "y" }));
    expect(disabledEvents(seen))
      .toEqual([]);
  });
});

/** Every event a node's stream emits from now on, unwrapped. */
const listen = (stream: Parameters<typeof subscribe>[0]): FormEvent<unknown>[] => {
  const seen: FormEvent<unknown>[] = [];
  subscribe(stream as never, {
    next: (item) => seen.push(valueOrThrow(item as never) as FormEvent<unknown>),
  });
  return seen;
};

describe("form: events", () => {
  interface Trip {
    readonly name: string;
    readonly address: { readonly city: string };
  }
  const trip = (): Trip => ({ name: "Ada", address: { city: "Paris" } });
  const tripPath = path<Trip>();

  test("a value change in code is a valueChanged event with the new value", () => {
    const model = signal(trip());
    const f = form(model);
    const seen = listen(f.name().events);
    f.name()
      .value
      .set("Bo");
    expect(seen)
      .toEqual([{ kind: "valueChanged", field: f.name, source: "programmatic", payload: { value: "Bo" } }]);
  });

  test("a child's event reaches its parent and the root, with the child as the field", () => {
    const f = form(signal(trip()));
    const atRoot = listen(f().events);
    f.address.city()
      .value
      .set("Rome");
    const city = atRoot.find((event) => event.kind === "valueChanged" && event.field === f.address.city);
    expect(city)
      .toEqual({ kind: "valueChanged", field: f.address.city, source: "programmatic", payload: { value: "Rome" } });
  });

  test("a change by the user is a valueChanged event with source ui; a touch is one touched event", () => {
    const f = form(signal(trip()));
    const seen = listen(f.name().events);
    fromUi(() => f.name().value.set("Bo"));
    fromUi(() => markTouched(f.name));
    markTouched(f.name);
    expect(seen.filter((event) => event.kind === "valueChanged"))
      .toEqual([{ kind: "valueChanged", field: f.name, source: "ui", payload: { value: "Bo" } }]);
    expect(seen.filter((event) => event.kind === "touched"))
      .toEqual([{ kind: "touched", field: f.name, source: "ui", payload: undefined }]);
  });

  test("a status change is a statusChanged event with the new status and its errors", () => {
    const model = signal(trip());
    const f = form(model, [required(tripPath.name)]);
    const seen = listen(f.name().events);
    model.update((x) => ({ ...x, name: "" }));
    expect(seen.find((event) => event.kind === "statusChanged"))
      .toEqual({
        kind: "statusChanged",
        field: f.name,
        payload: { status: "invalid", errors: [{ kind: "required" }] },
      });
  });

  test("submit is a submitted event on the root, with the form's value", () => {
    const f = form(signal(trip()));
    const atRoot = listen(f().events);
    const atName = listen(f.name().events);
    submit(f.name);
    expect(atRoot.find((event) => event.kind === "submitted"))
      .toEqual({ kind: "submitted", source: "programmatic", payload: { value: trip() } });
    expect(atName.some((event) => event.kind === "submitted"))
      .toBe(false);
  });

  test("a reset is one reset event on the root, after the values or the flags are reset", () => {
    const model = signal(trip());
    const f = form(model);
    const atRoot = listen(f().events);
    f.name()
      .value
      .set("Bo");
    reset(f);
    expect(atRoot.filter((event) => event.kind === "reset"))
      .toEqual([{ kind: "reset", source: "programmatic", payload: undefined }]);
    expect(model().name)
      .toBe("Ada");
  });
});
