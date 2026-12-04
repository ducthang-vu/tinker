# @tinker/forms

Forms for Tinker: a tree of fields over a signal that holds the form's model. Each node of the
tree is one part of the model, with its value as a writable signal and whether it is disabled.

```ts
import { signal } from "@tinker/core";
import { disabled, form } from "@tinker/forms";
import { path } from "@tinker/functional";

interface Signup {
  readonly name: string;
  readonly company: string;
  readonly vat: string;
  readonly address: { readonly city: string; readonly zip: string };
}

const model = signal<Signup>({ name: "", company: "", vat: "", address: { city: "", zip: "" } });
const p = path<Signup>();
const f = form(model, [disabled(p.vat, (signup) => signup.company === "")]);

f.name().value.set("Ada");   // model().name is "Ada"
f.vat().disabled();          // true: there is no company
f.address.city().value();    // ""
```

- [The tree](#the-tree)
- [Values](#values)
- [Disabled](#disabled)
- [Validation and status](#validation-and-status)
- [What it does not do yet](#what-it-does-not-do-yet)

## The tree

`form(model, rules)` returns the root of a tree that mirrors the model: each key of a record is a
node, one step further. Calling a node gives its state, `{ value, disabled }`:

```ts
f.address          // the node of the address: a field, and a group of city and zip
f.address.city     // the node of the city
f.address.city()   // its state
f()                // the state of the whole model
```

A node's properties are only the keys of the model, so a key named `value`, `disabled`, `name` or
`length` is a node like any other. The same node is the same object: `f.address.city ===
f.address.city`.

The tree stops where a path does (see `path` in `@tinker/functional`): at a list, at a value that
may be `undefined` or `null`, and at a leaf such as a string, a number or a `Date`. Such a node is
one field holding the whole value: `f.tags().value` is a signal of the whole list.

A key named `then` is not a node, so that a promise does not take the tree for a promise. A node
prints as its route: `field(address.city)`.

## Values

A node's `value` is `focus(model, path)` (see `focus` in `@tinker/core`): a writable signal on its
part of the model. The model stays the only state:

- writing a node writes the model, with a new whole that shares every branch it did not change;
- setting the model moves every node;
- a node is notified only when its own part changes.

## Disabled

`disabled(path, when?)` is a rule: the node of `path` is disabled while `when` holds. `when` gets
the whole model, so a node can depend on any other field, and the rule follows the model as it
changes. Without `when`, the node is always disabled.

```ts
const f = form(model, [
  disabled(p.vat, (signup) => signup.company === ""),
  disabled(p.id),
]);
```

- A disabled node disables every node under it, so `disabled(p.address)` disables the city and
  the zip, and `disabled(p)` the whole form.
- A node with several rules is disabled when any of them holds.
- `disabled` describes the node: it does not stop a write to its value. The `[field]` directive
  disables the element through its host (see `FIELD_HOST`).

## Validation and status

Rules check a node's value. Each takes the node's path, then its bound, and an optional `when` that
says whether the rule applies, given the whole model:

- `required(path)`: the value is not `null`, `undefined`, or an empty text or list;
- `greaterThan`, `strictlyGreaterThan`, `smaller`, `strictlySmaller` and `isEqual`: a number or a
  date against a bound;
- `regex(path, pattern)` and `email(path)`: a text that matches;
- `minLength` and `maxLength`: the length of a text, a list or a set.

A rule does not check a value that is missing: `required` reports that. A disabled node is not
checked.

Each node has `errors`, its own rules' errors, and `allErrors`: the errors of the node and of every
node under it, each with the node it is on, as `{ field, error }`. A node's `status` is `"invalid"`
while `allErrors` is not empty, so a group is invalid when any enabled field under it is:

```ts
const f = form(model, [required(p.address.city)]);
f.address().status();   // "invalid" while the city is empty
f().allErrors();        // [{ field: f.address.city, error: { kind: "required" } }]
```

Every rule's node exists from the moment the form is made, even before the app reads it, so the
roll-up never misses a field.

## What it does not do yet

`NativeField` (the `input`, `textarea` and `select` directive) binds a node to a native control:
text-like inputs, number inputs, checkboxes, radio buttons, `textarea` and `select`. A component
binds the same way by providing `FIELD_HOST`. The planned work, and what is left out, is in
[IMPROVEMENTS.md](IMPROVEMENTS.md): async validators, submitting the model, and nodes for the items
of a list.
