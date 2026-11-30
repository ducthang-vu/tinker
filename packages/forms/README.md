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
- `disabled` describes the node: it does not stop a write to its value. The `[field]` directive,
  planned next, will use it to disable the element.

## What it does not do yet

`NativeField` (the `input`, `textarea` and `select` directive) binds a node to a native control:
text-like inputs, number inputs, checkboxes, radio buttons, `textarea` and `select`. A component
binds the same way by providing `FIELD_HOST`. The planned work, and what is left out, is in
[IMPROVEMENTS.md](IMPROVEMENTS.md): validation, touched and dirty state, and nodes for the items of
a list.
