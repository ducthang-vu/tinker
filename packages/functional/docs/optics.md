# Optics

An optic is a handle on one part of an immutable value. It reads the part, and it writes a new part
back: writing gives a new whole, which shares every branch the write did not touch, and the old
value is never changed. Optics let code work on a field deep inside a value without copying the
value by hand. Sources: [`src/lib/optics/`](../src/lib/optics/), with the full reference in
[the optics README](../src/lib/optics/README.md).

- [An example](#an-example)
- [The kinds](#the-kinds)
- [Composing](#composing)
- [Ready-made optics](#ready-made-optics)
- [Paths](#paths)
- [Unchanged means the same whole](#unchanged-means-the-same-whole)
- [On a signal: `focus`](#on-a-signal-focus)
- [Limits](#limits)

## An example

```ts
import { compose, prop } from "@tinker/functional";

interface Address { readonly city: string; readonly zip: string }
interface User { readonly name: string; readonly address: Address }

const city = compose(prop<User>()("address"), prop<Address>()("city"));

const ada: User = { name: "Ada", address: { city: "Paris", zip: "75001" } };
city.get(ada);                  // "Paris"
const moved = city.set("Rome", ada);
// moved.address.city is "Rome"; ada is unchanged, and moved.name is the same as ada.name
```

## The kinds

An optic is one of five kinds, and the kind says what the part is. Each kind is a class, built with
`Iso.of`, `Lens.of`, `Prism.of`, `Optional.of` or `Traversal.of`. Every single-part kind also has
`modify(fn, whole)`, which sets the part to `fn` of its current value.

| Kind | The part | Read | Write |
|---|---|---|---|
| `Iso<S, A>` | is the same information as the whole, in another form | `to(whole)` | `from(part)` |
| `Lens<S, A>` | is always there | `get(whole)` | `set(part, whole)` |
| `Prism<S, A>` | is one case of a sum, and the whole can be built from it | `preview(whole)`, a `Maybe<A>` | `review(part)` |
| `Optional<S, A>` | may be missing | `preview(whole)`, a `Maybe<A>` | `set(part, whole)` |
| `Traversal<S, A>` | is any number of parts, possibly none | `toArray(whole)` | `modify(fn, whole)`, `set(part, whole)` |

Weaker kinds are the ones with less to promise. An Iso is a Lens and a Prism; a Lens and a Prism are
each an Optional; and an Optional is a Traversal.

An Iso is for a conversion that undoes itself. An Euro amount in cents is one:

```ts
import { Iso } from "@tinker/functional";

const cents = Iso.of((euros: number) => Math.round(euros * 100), (c: number) => c / 100);
cents.to(1.5);           // 150
cents.from(150);         // 1.5
```

A Lens is for a part that is always there, such as a field of a record:

```ts
import { Lens } from "@tinker/functional";

const name = Lens.of(
  (user: User) => user.name,
  (value: string, user: User) => (user.name === value ? user : { ...user, name: value }),
);
name.get(ada);                              // "Ada"
name.modify((n) => n.toUpperCase(), ada);   // a new user named "ADA"
```

An Optional is for a part that may be missing, such as the item at a position of a list. `preview`
says whether the part is there, and `set` replaces the part only when it is there. Setting a missing
part does not add it:

```ts
import { at, match } from "@tinker/functional";

const second = at<string>(1);
match(second.preview(["a", "b"]), { Some: (s) => s, None: () => "none" }); // "b"
second.set("c", ["a"]);                                                    // ["a"]
```

A Prism is for a part that is one case of a sum, such as the value of a `Right`. Unlike an
Optional, it can build its whole from the part: `review` makes a `Right` holding the value. `set`
on a whole that is another case returns that whole unchanged, because it never switches the case;
use `review` to make a new one:

```ts
import { Left, Right, right } from "@tinker/functional";

const ok = right<number, string>();
ok.preview(Right.of<number, string>(7));    // Some(7)
ok.preview(Left.of<string, number>("no"));  // None
ok.review(7);                               // Right(7)
```

A Traversal is for a whole with any number of parts, such as every item of a list. `toArray` lists
the parts in order, and `modify` or `set` changes all of them at once. A list whose parts come back
unchanged is returned as it is, so a signal holding it sees no change:

```ts
import { each, values } from "@tinker/functional";

each<number>().toArray([1, 2, 3]);                 // [1, 2, 3]
each<number>().modify((n) => n * 2, [1, 2, 3]);    // [2, 4, 6]
values<string, number>().toArray(new Map([["a", 1], ["b", 2]])); // [1, 2]
```

## Composing

`compose(outer, inner)` reads `inner` inside the part `outer` reads. The result is the weaker of the
two kinds:

| `compose(outer, inner)` | inner: Iso | inner: Lens | inner: Prism | inner: Optional | inner: Traversal |
|---|---|---|---|---|---|
| **outer: Iso** | Iso | Lens | Prism | Optional | Traversal |
| **outer: Lens** | Lens | Lens | Optional | Optional | Traversal |
| **outer: Prism** | Prism | Optional | Prism | Optional | Traversal |
| **outer: Optional** | Optional | Optional | Optional | Optional | Traversal |
| **outer: Traversal** | Traversal | Traversal | Traversal | Traversal | Traversal |

A Lens inside a Prism, or a Prism inside a Lens, gives an Optional: the part is there only when the
Prism's case is. Composing is associative, so you may group the steps any way.

The `city` optic at the top is a composition of two Lenses, so it is a Lens. Reading an Optional
through a Lens is an Optional:

```ts
import { compose, entry, prop } from "@tinker/functional";

interface Line { readonly id: number; readonly qty: number }
interface Order { readonly lines: ReadonlyMap<number, Line> }

const qtyOfLine2 = compose(
  compose(prop<Order>()("lines"), entry<number, Line>(2)),
  prop<Line>()("qty"),
);

const order: Order = { lines: new Map([[1, { id: 1, qty: 1 }], [2, { id: 2, qty: 5 }]]) };
qtyOfLine2.preview(order);                    // Some(5)
qtyOfLine2.set(9, { lines: new Map() });      // the same empty Map: there is no line 2
```

## Ready-made optics

| Optic | Kind | Reads |
|---|---|---|
| `prop<S>()(key)` | Lens | one key of a record |
| `at<T>(index)` | Optional | the item at a position of a list |
| `entry<K, V>(key)` | Optional | the value under `key` in a `Map` |
| `some<T>()` | Prism | the value of a `Some` |
| `right<T, E>()` | Prism | the value of a `Right` |
| `left<T, E>()` | Prism | the error of a `Left` |
| `each<T>()` | Traversal | every item of a list, in order |
| `values<K, V>()` | Traversal | every value of a `Map`, in its order |

`prop` is curried, so TypeScript checks the key against the record type: `prop<Address>()("zip")` is
a Lens, and `prop<Address>()("country")` is a type error.

`entry` follows a key rather than a position, so it reads the same value after other entries are
added or removed. It reads nothing once the key is gone. `set` replaces the value under a key that is
there, and it never changes a key: a Map without the key comes back as it was, the same Map. A
list has no such optic, because an item's position changes when items move; use `at` for a position.
Keys compare as a `Map` compares them, so `NaN` finds `NaN`.

## Paths

A path names keys, as you would read the value, and it builds an optic. `path<S>()` is the path to
the whole, and each key of it is one step further:

```ts
import { optic, path } from "@tinker/functional";

interface Person { readonly name: string; readonly address: Address }

const p = path<Person>();
optic(p.address.city).get(ada);   // "Paris"
```

A path is a handle, not an optic, and `optic(path)` gives the optic. Its keys step into records; `follow` and `present` step into the rest.
They do not step into a list, nor past a value that may be missing. For a missing value, `present`
continues as an Optional. For a list, `follow` continues with any optic, such as `at`:

```ts
import { at, follow, path, present, optic } from "@tinker/functional";

interface Profile { readonly spouse: { readonly name: string } | null; readonly lines: readonly Line[] }

const q = path<Profile>();
const profile: Profile = { spouse: null, lines: [{ id: 2, qty: 5 }] };
optic(present(q.spouse).name).preview(profile); // None: there is no spouse
const qty0 = follow(q.lines, at<Line>(0)).qty;
qty0.preview(profile);                          // Some(5)
```

`parentOf(path)` gives the path one step up, and `undefined` for the root.

Compare paths with `===`: a path has no data of its own, so a deep equality that reads only keys
finds any two paths equal.

## Unchanged means the same whole

Setting a part to the value it already holds returns **the same whole**, not a copy. Parts compare
with `Object.is`:

```ts
city.set("Paris", ada) === ada;   // true
qtyOfLine2.set(5, order) === order; // true, at any depth
```

This is what makes optics work with signals. A signal holding the whole compares the new value with
the old, so a write that changes nothing notifies no one.

## On a signal: `focus`

`focus`, from `@tinker/core`, applies an optic to a writable signal. The focus reads the part, and
writing it writes a new whole to the source. The source stays the one state, so setting it moves
every focus on it:

```ts
import { focus, signal } from "@tinker/core";

const user = signal(ada);
const userCity = focus(user, city);   // a Signal<string>
userCity();                           // "Paris"
userCity.set("Rome");                 // user() is a new user, with a new address
```

A Lens or an Iso gives a plain `Signal<A>`. An Optional gives a `FocusedSignal<A>`, which reads
`Maybe<A>`: `Some` while the part is there, and `None` when it is not. Writes to a missing part do
nothing:

```ts
const source = signal(order);
const line2 = focus(source, compose(prop<Order>()("lines"), entry<number, Line>(2)));
line2();                                  // Some(line 2)
source.set({ lines: new Map() });
line2();                                  // None
```

A Prism gives a `FocusedSignal` too, like an Optional: its part is there while the whole is that
case, and a write never switches the case. A Traversal gives a `FocusedParts`: reading it lists the
parts in order, and `update` changes each one. Its parts are compared with `isEqual`:

```ts
const lines = focus(source, compose(prop<Order>()("lines"), each<Line>()));
lines();                                  // every line, in order
lines.update((l) => ({ ...l, qty: 0 }));  // every line's qty becomes 0
```

## Limits

- **`focus` of a Traversal takes no `equal`.** Its parts are always compared with `isEqual`.
- **`prop` copies a record with a spread.** An instance of a class comes back as a plain object,
  without its prototype. Use optics on records, not on class instances.
- **A path does not step into symbol keys, or into the entries of a `Map`.**
- **Optics do not mutate.** They work on values that are treated as immutable.
