# Protocols: match, use and equality

A value of the library is a box with a case: a `Right` or a `Left`, or a `Some` or a `None`. Two protocols say how a program reads that case, and how it decides that
two values are the same. The first is **matching**: `match` reads a case and returns a value, and
`use` runs an effect. The second is **equality**: `isEqual` compares two values by their contents,
and a type can give its own rule. Sources: [`src/lib/core/match.ts`](../src/lib/core/match.ts) and
[`src/lib/core/equality.ts`](../src/lib/core/equality.ts).

- [Matching](#matching)
- [`match`: a pure read](#match-a-pure-read)
- [`use`: an effect](#use-an-effect)
- [Equality](#equality)
- [`isEqual`](#isequal)
- [Your own equality: `defineEquality`](#your-own-equality-defineequality)
- [Limits](#limits)

## Matching

A matchable box carries its case under the `MATCHABLE` symbol: the case's name and the values it
holds, in order. `Right` is `{ name: "Right", args: [value] }`, and `Left` is
`{ name: "Left", args: [error] }`. The library's boxes are matchable, and so is any value that
implements the same shape.

Reading a case with `match` means handing a function for each case name, not checking a flag:

```ts
import { Left, match, Right, type Either } from "@tinker/functional";

const parse = (text: string): Either<number, string> =>
  /^\d+$/.test(text) ? Right.of(Number(text)) : Left.of("not a number");

match(parse("7"), { Right: (n) => n * 2, Left: (why) => why.length }); // 14
```

Each handler receives the case's values, in order. A handler must exist for every case of the box:
leave one out and the program is a type error. At run time, a box whose case has no handler throws.

## `match`: a pure read

`match` is a pure read. Each handler returns a value, and `match` returns what the handler of the
case returns. It never runs an effect of its own, so the same box gives the same result each time.

Use `match` to compute. To go from a `Maybe` to a `string` with a default, to pick a view from a
state, to turn a result into a message:

```ts
import { match, None, Some } from "@tinker/functional";

const greet = (user: Maybe<{ readonly name: string }>) => match(user, {
  Some: (u) => `Hello ${u.name}`,
  None: () => "Who are you?",
});
```

A handler that calls `console.log` or writes to the page is an effect, and does not belong in
`match`: use `use` for it.

## `use`: an effect

`use` is the effect counterpart. Its handlers do something and return nothing, or they return a
promise, which `use` awaits:

```ts
import { Left, use } from "@tinker/functional";

use(Left.of("offline"), {
  Right: (value) => show(value),
  Left: (error) => report(error),
});
```

For handlers that are async, the result is a promise, and the promise settles when the handler's
does:

```ts
await use(await loadUser(id), {
  Right: async (user) => render(user),
  Left: async (error) => showError(error),
});
```

The handler chosen by the case runs once. `use` does not run the other handlers, and it does not
catch a failure inside a handler: a handler that throws makes `use` throw, and the promise it
returns reject.

The rule that keeps the two apart: **`match` computes, `use` acts.** A handler of `match` that
acts is an effect written as a read, so it belongs in `use`.

## Equality

Two values are equal when they hold the same thing. For numbers and strings, that is the value. For
an object, it is the contents: two records with the same keys and equal values, two arrays with equal
elements, two Maps with equal keys and equal values, two Sets with equal members, two Dates at the
same time. A function is equal only to itself, because it holds code.

Keys and members compare by value too. Primitives match by value as before (a Set or Map finds them
with `has`). An object key or member matches an equal object on the other side, and each object
matches only one partner, so `new Set([[1], [1]])` is not equal to `new Set([[1], [2]])`. A Map's
object keys match as pairs with their values. That matching compares each object with the other
side's objects, so it costs O(n²) in the number of object keys or members.

Equality is the library's default for objects. A type that needs identity says so with
`defineEquality`, below.

## `isEqual`

`isEqual(a, b)` decides equality, and it is the one comparison the library uses for boxes, for the
laws, and for optic keys:

```ts
import { isEqual, None, Right, Some } from "@tinker/functional";

isEqual({ a: 1 }, { a: 1 });                       // true: same contents
isEqual([1, 2], [1, 2]);                           // true
isEqual(new Date(0), new Date(0));                 // true: same time
isEqual(new Set([1, 2]), new Set([2, 1]));         // true: same members
isEqual(new Set([{ a: 1 }]), new Set([{ a: 1 }])); // true: members equal by value
isEqual(NaN, NaN);                                 // true: NaN is equal to itself here
isEqual(0, -0);                                    // true
isEqual(() => 1, () => 1);                         // false: two functions
isEqual(Some.of(1), Some.of(1));                   // true: boxes compare by case and value
isEqual(Right.of(1), Some.of(1));                  // false: different cases
```

A box holds its type as a brand, so a plain object with the same fields is not equal to the box:

```ts
isEqual(Some.of(1), { name: "Some", args: [1] }); // false: no brand, no MATCHABLE shape
```

Some built-in objects have state the keys do not show, so they are equal only to themselves. These
are `RegExp`, `Error`, `Promise`, `WeakMap`, `WeakSet`, `WeakRef`, `ArrayBuffer`, `DataView`, and the
boxed primitives (`new Number(1)`, `new String("a")`).

Cycles terminate. Two values that contain themselves are equal when their structure unfolds the same
way:

```ts
const a: { self?: unknown } = {};
a.self = a;
const b: { self?: unknown } = {};
b.self = b;
isEqual(a, b);                                     // true
```

Equality compares only the own, enumerable string keys. A `#private` field, and a symbol key, are not
compared. Two objects with different prototypes are never equal, so an instance of a class is equal
only to another instance of the same class with equal fields.

## Your own equality: `defineEquality`

A type that wants identity, or a rule of its own, implements the `EQUALS` protocol. `defineEquality`
attaches it to an object:

```ts
import { defineEquality, isEqual } from "@tinker/functional";

// Two tokens are the same token when their ids match, whatever else they hold.
const token = (id: number) => defineEquality({ id, cache: new Map() }, (self, other) =>
  typeof other === "object" && other !== null && "id" in other && other.id === self.id);

isEqual(token(1), token(1));                       // true, though their caches differ
```

With no rule, `defineEquality(target)` compares by identity, as `Object.is`:

```ts
const handle = defineEquality({ id: 1 });
isEqual(handle, { id: 1 });                        // false: the handle is equal only to itself
```

The rule must be an equivalence relation: reflexive, symmetric and transitive. `isEqual` makes
symmetry hold for a mixed pair, since both sides must agree, but it cannot check transitivity.
An `EQUALS` that is not a function is a `TypeError`, even when the two values are the same object.

## Limits

- **`isEqual` is a deep comparison, so it can be slow on large values.** It compares every key.
  Give a large value its own `EQUALS` when identity or one key is enough.
- **Classes are compared by their own fields.** Two instances of one class with equal fields are
  equal, and `#private` state is not compared. Use `defineEquality` when that is not what you want.
- **The library cannot check that an `EQUALS` is transitive.** It checks symmetry for mixed pairs,
  and the rest is the type's responsibility.
