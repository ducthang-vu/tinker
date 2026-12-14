# Optics

An optic reads one part of an immutable value, and writes it back. Writing never changes the
value: it returns a new one, which shares every branch the write did not touch.

```ts
import { compose, prop } from "@tinker/functional";

interface Address { readonly city: string; readonly zip: string }
interface User { readonly name: string; readonly address: Address }

const city = compose(prop<User>()("address"), prop<Address>()("city"));

const ada: User = { name: "Ada", address: { city: "Paris", zip: "75001" } };
city.get(ada);                    // "Paris"
const moved = city.set("Rome", ada);
// moved is { name: "Ada", address: { city: "Rome", zip: "75001" } }
// ada is unchanged; moved.address is a new object, the rest is shared
```

The source is in this folder: `optics.ts` (the five kinds and `compose`), `accessors.ts`
(the ready-made optics) and `path.ts` (paths). Known gaps are in the package's [IMPROVEMENTS.md](../../../IMPROVEMENTS.md).

- [The three kinds](#the-three-kinds)
- [Ready-made optics](#ready-made-optics)
- [Composing](#composing)
- [The same whole when nothing changes](#the-same-whole-when-nothing-changes)
- [Paths](#paths)
- [On a signal: `focus`](#on-a-signal-focus)
- [Writing your own optic](#writing-your-own-optic)
- [Testing an optic against its laws](#testing-an-optic-against-its-laws)
- [What optics do not do](#what-optics-do-not-do)

## The three kinds

| Kind | The part | Read | Write |
|---|---|---|---|
| `Iso<S, A>` | is the whole, in another form | `to(whole)` | `from(part)` |
| `Lens<S, A>` | is always there | `get(whole)` | `set(part, whole)` |
| `Optional<S, A>` | may be missing | `preview(whole)`: a `Maybe<A>` | `set(part, whole)` |

Every kind also has `modify(fn, whole)`, which sets the part computed from the current one.

### Iso

The whole and the part hold the same information. `to` and `from` undo each other.

```ts
import { Iso } from "@tinker/functional";

const cents = Iso.of((euros: number) => Math.round(euros * 100), (c: number) => c / 100);
cents.to(1.5);                       // 150
cents.from(150);                     // 1.5
cents.modify((c) => c + 1, 1.5);     // 1.51
```

### Lens

The part is always there: a key of a record, a field of an object.

```ts
import { Lens } from "@tinker/functional";

const name = Lens.of(
  (user: User) => user.name,
  (name: string, user: User) => (user.name === name ? user : { ...user, name }),
);
name.get(ada);                              // "Ada"
name.set("Eve", ada);                       // a new user named Eve
name.modify((n) => n.toUpperCase(), ada);   // a new user named ADA
```

### Optional

The part may be missing: an item of a list, a key that may be absent. `preview` says whether it is
there. `set` replaces the part when it is there, and returns the whole unchanged when it is not: it
never adds the part.

```ts
import { at, match } from "@tinker/functional";

const second = at<string>(1);
match(second.preview(["a", "b"]), { Some: (s) => s, None: () => "none" }); // "b"
match(second.preview(["a"]), { Some: (s) => s, None: () => "none" });      // "none"
second.set("c", ["a", "b"]);   // ["a", "c"]
second.set("c", ["a"]);        // ["a"]: no second item, nothing to replace
```

## Ready-made optics

| Optic | Kind | Reads |
|---|---|---|
| `prop<S>()(key)` | Lens | one key of a record |
| `at<T>(index)` | Optional | the item at a position of a list |
| `entry<K, V>(key)` | Optional | the value under `key` in a `Map` |

### `prop`

`prop` is curried: the first call takes the record type, and the second the key, which TypeScript
checks against that type.

```ts
const zip = prop<Address>()("zip");     // Lens<Address, string>
prop<Address>()("country");             // type error: not a key of Address
```

Its `set` copies the record with a spread, so the result is a plain object. Use it on records, not
on class instances.

### `at`

The item is missing when the index is not a whole number from 0 to the length less one, and when
the list has a hole there. A negative index does not count from the end.

```ts
at<string>(-1).preview(["a", "b"]);     // None
at<string>(0.5).preview(["a", "b"]);    // None
at<string | undefined>(0).preview([, "b"]); // None: a hole is missing, and set does not fill it
```

### `entry`

`entry(key)` follows a key of a `Map`, so it reads the same value after other entries are added or
removed. It reads nothing once the key is gone. `set` replaces the value under a key that is there,
and it never changes a key: a Map without the key comes back as it was, the same Map. Keys compare as
a `Map` compares them, so `NaN` finds `NaN`. Use `at` for a position in a list.

```ts
import { entry } from "@tinker/functional";

interface Line { readonly id: number; readonly qty: number }
const lines = new Map<number, Line>([[1, { id: 1, qty: 1 }], [2, { id: 2, qty: 5 }]]);

const line2 = entry<number, Line>(2);
line2.modify((line) => ({ ...line, qty: 6 }), lines);
// a new Map: key 1 is shared, key 2 holds { id: 2, qty: 6 }
line2.preview(new Map([[2, lines.get(2)!]]));  // Some(the line with key 2)
line2.preview(new Map([[1, lines.get(1)!]]));  // None: there is no key 2
```

## Composing

`compose(outer, inner)` reads `inner` inside the part that `outer` reads. The result is the weaker
kind of the two:

| `compose(outer, inner)` | inner: Iso | inner: Lens | inner: Optional |
|---|---|---|---|
| **outer: Iso** | Iso | Lens | Optional |
| **outer: Lens** | Lens | Lens | Optional |
| **outer: Optional** | Optional | Optional | Optional |

```ts
interface Order { readonly lines: ReadonlyMap<number, Line> }

// Lens then Optional: an Optional
const qtyOfLine2 = compose(
  compose(prop<Order>()("lines"), entry<number, Line>(2)),
  prop<Line>()("qty"),
);
const order: Order = { lines };
qtyOfLine2.preview(order);          // Some(5)
qtyOfLine2.set(9, order);           // a new order, a new Map, a new line 2; line 1 is shared
qtyOfLine2.set(9, { lines: new Map() }); // a new order is not made: there is no line 2
```

Composing more than two optics is composing in steps, as above. `compose` is associative: the
grouping does not change the result.

Each kind can stand in for a weaker one: `toLens()` turns an Iso into a Lens, and `toOptional()`
turns any optic into an Optional. `compose` uses them itself, so you need them only for code that
takes one kind.

## The same whole when nothing changes

Every optic here follows one rule: setting the part to the value it already holds returns **the
same whole**, not a copy. Parts compare with `Object.is`.

```ts
city.set("Paris", ada) === ada;          // true
qtyOfLine2.set(5, order) === order;      // true, at any depth
```

This is what makes optics work with signals. A signal holding the whole compares the new value
with the old one by reference. When nothing changed, the whole is the same object, so the signal
sees no change and notifies no one. When one part changed, only the objects on the path to it are
new, so a reader of any other part still sees the same object.

## Paths

A path builds an optic by naming keys, as you would read the value. `path<S>()` is the path to the
whole; each key of it is a path one step further.

```ts
import { follow, optic, path, present } from "@tinker/functional";

interface User {
  readonly name: string;
  readonly nickname?: string;
  readonly address: Address;
  readonly spouse: { readonly name: string } | null;
  readonly lines: readonly Line[];
}

const p = path<User>();
optic(p.address.city);         // Lens<User, string>
optic(p.address.city).set("Rome", user);
```

A path is a handle, not an optic: its properties are only the keys of the value, so a key named
`get`, `set` or `kind` is a key like any other. `optic(path)` gives its optic, and `focus` takes a
path as it takes an optic.

### What a path can step into

- **A key of a record** is a Lens step, so a path of keys is a Lens.
- **A key that may be missing or `null`** (`nickname?: string`) is a Lens too, on the value or
  `undefined`. Setting it sets the key; setting it to `undefined` keeps the key, holding
  `undefined`.
- **Past a value that may be missing or `null`,** TypeScript offers no key. `present(path)`
  continues when the value is there, as an Optional that never creates the value:

  ```ts
  const spouseName = present(p.spouse).name;   // Path<User, string, "Optional">
  optic(spouseName).preview(user);             // Some(name), or None without a spouse
  optic(spouseName).set("Bo", single);         // single, unchanged: there is no spouse to rename
  ```

- **Into a list,** TypeScript offers no key either. `follow(path, optic)` continues with any optic:
  `at`, `entry`, a Prism such as `some`, or your own. After an Optional or a Prism, the rest of the
  path is an Optional:

  ```ts
  const qty0 = follow(p.lines, at<Line>(0)).qty;  // an Optional path
  ```

- **Into every item,** `each` and `values` are Traversals. After one, the path is a Traversal, and a
  key after it reads that key of every item. A Traversal path is focused as a `FocusedParts`:

  ```ts
  const qties = follow(p.lines, each<Line>()).qty;  // a Traversal path: Path<User, number, "Traversal">
  focus(user, qties).update((q) => q + 1);          // every line's qty goes up by one
  ```

- **A leaf** (a string, a number, a `Date`, a `Map`, a function, …) has no keys on a path.

### The same path is the same object

`p.address.city === p.address.city`, even from two calls of `path()`, since a path holds no type at
run time. `present(x)` is always the same path for the same `x`, and `follow(x, o)` is the same
path for the same optic object `o`. So a path can be a key in a `Map`: forms will key their fields'
state by path.

Compare paths with `===` (or `toBe`). A path has no data of its own, so a deep equality that reads
only keys, such as Vitest's `toEqual`, finds any two paths equal. A path prints as its route: `path(address.city)`,
`path(lines[Optional].qty)`, `path(lines[Traversal].qty)`, `path(spouse?.name)`.

`parentOf(path)` is the path a path continues: `parentOf(p.address.city)` is `p.address`, and
`undefined` for the root. Forms use it to make the nodes above a rule's node before the app reads them.

## On a signal: `focus`

`focus` in `@tinker/core` applies an optic to a writable signal. It gives a writable signal on the
part: reading it reads the part, and writing it updates the source with a new whole. The source
stays the only state, so setting the source moves every focus on it.

```ts
import { focus, signal } from "@tinker/core";

const user = signal(ada);
const userCity = focus(user, city);   // Signal<string>
userCity();                           // "Paris"
userCity.set("Rome");                 // user() is a new user, with a new address
userCity.update((c) => c.toUpperCase());
```

Because of the rule above, a focus is notified only when its own part changes. Setting the value a
part already holds leaves the source as it is, and a write to another part leaves this part's value
the same object.

A Lens or an Iso gives a plain `Signal<A>`. An Optional gives a `FocusedSignal<A>`: reading it gives
`Some(part)` or `None`, and `set` and `update` do nothing while the part is missing. A Prism gives a
`FocusedSignal<A>` too: its part is there while the whole is that case, and a write never switches
the case.

A Traversal gives a `FocusedParts<A>`. Reading it lists the parts in order, `update` changes each
part, and `set` sets every part to the same value. The parts are compared with `isEqual`, so a
signal holding them notifies no one when the parts are the same. Over a focus that may be missing,
the parts are `[]` while it is missing.

```ts
const source = signal(order);
const line = focus(source, compose(prop<Order>()("lines"), entry<number, Line>(2)));
line();                                         // Some(line 2)
line.update((l) => ({ ...l, qty: l.qty + 1 })); // the order holds a new line 2
source.set({ lines: new Map() });
line();                                         // None
line.set({ id: 2, qty: 1 });                    // nothing: there is no line 2 to replace
```

`focus` takes a path as it takes its optic: `focus(user, path<User>().address.city)` is a
`Signal<string>`, and `focus(user, present(p.spouse).name)` a `FocusedSignal<string>`.

A focus of a focus works too (`focus(focus(user, address), cityOfAddress)`), and reads the same
part as the focus of the composed optic.

## Writing your own optic

Build an optic from its functions with `Lens.of`, `Optional.of` or `Iso.of`. Follow the rule
above: return the whole itself when the part is unchanged, or, for an Optional, when the whole has
no part.

```ts
import { None, Optional, Some } from "@tinker/functional";

// The value under a key of a Map, which may be missing.
const entry = <K, V>(key: K) => Optional.of<ReadonlyMap<K, V>, V>(
  (map) => (map.has(key) ? Some.of(map.get(key) as V) : None.of<V>()),
  (value, map) => (!map.has(key) || Object.is(map.get(key), value)
    ? map
    : new Map(map).set(key, value)),
);
```

An Iso does not need the rule: as a Lens, it returns the same whole by itself when `to(whole)` is
already the part.

## Testing an optic against its laws

`@tinker/functional/testing` checks the laws of each kind, as it does for monads. Each checker
returns `[description, check]` pairs, and `check` throws when its law fails.

| Checker | Laws |
|---|---|
| `isoLaws` | `from(to(s))` is `s`; `to(from(a))` is `a` |
| `lensLaws` | get-set: `set(get(s), s)` is the same `s`; set-get: `get(set(a, s))` is `a`; set-set: `set(b, set(a, s))` is `set(b, s)` |
| `optionalLaws` | setting the part `s` holds is the same `s`; on an `s` with no part, `set(a, s)` is the same `s`; when `s` has a part, `preview(set(a, s))` is `Some(a)`; set-set |

"The same `s`" means the same object (`===`). Elsewhere the checkers compare with `equal`, which
defaults to `isEqual`: two objects are equal only when they are the same object. For records, pass
a structural equality:

```ts
import { isDeepStrictEqual } from "node:util";
import { test } from "vitest";
import { optionalLaws, EDGE_VALUES } from "@tinker/functional/testing";

const laws = optionalLaws({
  name: "entry(a)",
  optic: entry<string, unknown>("a"),
  samples: [new Map(), new Map([["a", 1]]), new Map([["b", 2]])], // with the part and without
  values: EDGE_VALUES,
  equal: isDeepStrictEqual,
});
for (const [description, check] of laws) {
  test(description, check);
}
```

For an Optional, give samples both with the part and without, or half of the laws check nothing.

## What optics do not do

- **`focus` of a Traversal takes no `equal`.** Its parts are compared with `isEqual`.
- **No signals of their own.** Optics work on plain values; `focus`, in `@tinker/core`, applies
  them to a signal.
- **No mutation.** An optic never changes the value it is given, so it works only on data treated
  as immutable.
- **No class instances in `prop`, or in a path.** Their copy is a plain object, without the class's
  prototype. Paths step into plain records only: not symbol keys, nor the entries of a `Map`.
