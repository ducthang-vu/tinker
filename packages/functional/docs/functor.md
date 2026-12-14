# Functor: map, flatMap and ap

## What a functor is

A functor is a box that holds values, and that can change the values inside it without changing
its shape. An array of numbers, a value that may be missing, and a result that may be an error
are all boxes. The one operation a functor needs is `map`: given a function from the value to a
new value, it returns a box of the same kind, holding the new value.

```ts
import { map, None, Some } from "@tinker/functional";

map([1, 2, 3], (n: number) => n * 2);          // [2, 4, 6]: same length, doubled values
map(Some.of(2), (n: number) => n * 10);         // Some(20): still a Some
map(None.of<number>(), (n: number) => n * 10);  // None: the function is skipped
```

Two laws say that `map` changes only the values and never the box:

- **identity:** mapping with the function that returns its argument changes nothing;
- **composition:** mapping with `f` and then with `g` is the same as mapping once with `g` after `f`.

The laws are checked in [The laws](#the-laws). `map` needs only a functor, because its function
returns a plain value. When the function itself returns a box, use `flatMap`, which needs a monad
(described below).

This page covers `map`, `flatMap` and `ap` in the library. Source:
[`src/lib/algebra/functor.ts`](../src/lib/algebra/functor.ts).

- [What a functor is](#what-a-functor-is)
- [The three operations](#the-three-operations)
- [The built-in boxes](#the-built-in-boxes)
- [Native values: arrays, Maps and records](#native-values-arrays-maps-and-records)
- [Writing your own functor or monad](#writing-your-own-functor-or-monad)
- [Dictionaries: Applicative and Monad](#dictionaries-applicative-and-monad)
- [The laws](#the-laws)
- [Limits](#limits)

## The three operations

Each one takes the box first, or, in the data-last form, returns a function of the box, so it works
with `pipe`:

```ts
import { ap, flatMap, map, None, pipe, Some } from "@tinker/functional";

map(Some.of(2), (n: number) => n * 10);                 // Some(20)
pipe(Some.of(2), map((n: number) => n * 10));           // Some(20)

flatMap(Some.of(-1), (n) => (n > 0 ? Some.of(n) : None.of<number>())); // None

ap(Some.of((n: number) => n + 1), Some.of(2));          // Some(3)
```

- `map(box, f)` applies `f` to the value inside. The box keeps its case.
- `flatMap(box, f)` applies `f`, which itself returns a box, and gives that box. It needs a
  monad, not just a functor. `map` alone would nest the result: `map(Some.of(1), (n) => Some.of(n))`
  is `Some(Some(1))`. A monad's `flatMap` joins the inner box into the outer one, so the result is
  `Some(1)`. `map` needs only a functor, because `f` returns a plain value.
- `ap(ff, fa)` applies the function held in `ff` to the value held in `fa`. It is the applicative
  operation: it lets two independent boxes be combined.

`map` is `ap` with `of`: `map(x, f)` equals `ap(of(f), x)`. `flatMap` is stronger: the second step
can depend on the value of the first.

## The built-in boxes

| Box | `map` | `flatMap` | `ap` | What `map` does |
|---|---|---|---|---|
| `Some` / `None` (`Maybe`) | yes | yes | yes | Runs on `Some`, skips `None`. |
| `Right` / `Left` (`Either`) | yes | yes | yes | Runs on `Right`, skips `Left`. A step that throws propagates. |
| `Task` | yes | yes | yes | Maps its one result. A failure passes through. |
| `Stream` | yes | yes | yes | Maps each **item**. The end is not mapped. |
| `Emitter` | no | no | no | Not a functor. Map its `stream` instead. |

Notes on each:

- `Task` is a stream with one item, its outcome (see [`task.ts`](../src/lib/types/stream/task.ts)). So `map` on a task keeps one
  item and the result stays a `Task`:

  ```ts
  import { map, succeed } from "@tinker/functional";

  const next = map(succeed(2), (n: number) => n + 1); // a Task of 3
  ```

- `Stream` maps and chains its **items**, as an array does. Each step is recorded on the stream
  and runs once per subscriber:

  ```ts
  import { map, run, Stream } from "@tinker/functional";

  const doubled = map(Stream.fromIterable([1, 2]), (n: number) => n * 2);
  run(doubled, { next: (n) => console.log(n) }); // 2, then 4
  ```

  A stream's end is not mapped. No function of the package maps the end.

- `Emitter` is not a functor. It is the owner's side of a hot stream, and it has no MAP. Map the
  stream it hands out:

  ```ts
  import { Emitter, map } from "@tinker/functional";

  const clicks = Emitter.create<number>();
  const doubled = map(clicks.stream, (n: number) => n * 2);
  ```

## Native values: arrays, Maps and records

Arrays, native `Map`s and plain objects are mapped by `map` directly, with no wrapper:

```ts
import { map } from "@tinker/functional";

map([1, 2], (n: number) => n * 2);                       // [2, 4]
map(new Map([["a", 1]]), (n: number) => n + 1);          // Map { "a" => 2 }
map({ x: 1, y: 2 }, (n: number) => n * 10);              // { x: 10, y: 20 }
```

- An **array** maps each element.
- A **native `Map`** (its prototype is exactly `Map.prototype`) maps its values and keeps its keys
  and their order.
- A **plain object** (its prototype is `Object.prototype` or `null`) maps its own enumerable string
  keys, and keeps its prototype.

These are **functors only**. They have no `ap` and no `flatMap` of their own, because neither has a
lawful applicative or monad without extra structure. Arrays are the exception for the free
functions: `flatMap` on an array concatenates, so `flatMap([1, 2], (n) => [n, n])` is
`[1, 1, 2, 2]`, and `ap` on arrays is the cartesian product.

## Writing your own functor or monad

A value is a functor when it has a `[MAP]` method, and a monad when it also has `[CHAIN]`. No base
class and no registration are needed. For `ap`, add `[AP]`. The library's `map`, `flatMap` and `ap`
then work on the type:

```ts
import { CHAIN, type Chain, flatMap, type Functor, KIND, type Kind1, MAP, map } from "@tinker/functional";

interface IdentityK extends Kind1 {
  readonly type: Identity<this["arg"]>;
}

class Identity<T> implements Functor<T>, Chain<T> {
  declare readonly [KIND]: IdentityK;
  constructor(readonly value: T) {}

  [MAP]<U>(f: (value: T) => U): Identity<U> {
    return new Identity(f(this.value));
  }

  [CHAIN]<U>(f: (value: T) => Chain<U>): Chain<U> {
    return f(this.value);
  }
}

const label: Identity<string> = map(new Identity(1), (n: number) => `${n}`);
const chained: Identity<string> = flatMap(new Identity(1), (n: number) => new Identity(`${n}`));
```

- `[MAP]` maps the value and returns the same kind of box.
- `[CHAIN]` takes a function that returns a box, and returns that box of the result.
- `[AP]` (optional) takes a box holding a value, and applies the function this box holds to it.
- `declare readonly [KIND]: <Witness>` is an optional, type-only declaration. It adds no runtime
  property. It makes `map`, `flatMap` and `ap` keep the custom type (here `Identity<string>`, not a
  generic `Functor<string>`). Without it, the result is the generic `Functor` or `Chain`.

A type with `[MAP]` but no `[CHAIN]` is a functor and has no `flatMap`. Calling `flatMap` on it
throws `flatMap needs a chain: a value with the CHAIN method`.

## Dictionaries: Applicative and Monad

When code is generic over a box family, the family's operations are passed as a dictionary: an
`Applicative` holds `of`, `map` and `ap`; a `Monad` adds `flatMap`. A dictionary needs no class and
no symbol:

```ts
import { type Applicative, type Monad, ap, flatMap, map, Some, type MaybeK } from "@tinker/functional";

const maybeApplicative: Applicative<MaybeK> = {
  of: (value) => Some.of(value),
  map: (box, f) => map(box, f),
  ap: (ff, fa) => ap(ff, fa),
};

const maybeMonad: Monad<MaybeK> = {
  ...maybeApplicative,
  flatMap: (box, f) => flatMap(box, f),
};
```

The witnesses `MaybeK`, `EitherK<E>`, `StreamK<R, E>`, `TaskK<E>` and `ArrayK` name each family. The
dictionary of a family must agree with the box's own protocol: `map(box, f)` must equal the box's
MAP, and `ap(ff, fa)` its AP. Arrays are a family too: `of` is a singleton, and `ap` is the
cartesian product.

## The laws

A functor satisfies two laws, checked by `functorLaws` from `@tinker/functional/testing`:

- **identity:** `map(box, (v) => v)` equals `box`;
- **composition:** `map(map(box, f), g)` equals `map(box, (v) => g(f(v)))`.

```ts
import { test } from "vitest";
import { Some, None } from "@tinker/functional";
import { functorLaws } from "@tinker/functional/testing";

const maybeFunctor = {
  name: "Maybe",
  samples: [Some.of(1), None.of<number>()],
  map: (box, f) => map(box, f),
  f: (n: number) => n + 1,
  g: (n: number) => n * 2,
};

for (const [description, check] of functorLaws(maybeFunctor)) {
  test(description, check);
}
```

`applicativeLaws` (identity, homomorphism, interchange, composition, and `map` as `ap` with `of`)
and `monadLaws` check the other levels. Each law uses `isEqual` by default, so boxes compare by
value (see [`match.ts`](../src/lib/core/match.ts) for `match` and `use`, and [`equality.ts`](../src/lib/core/equality.ts) for `isEqual`).

## Limits

- **`Map` subclasses are not mapped.** Only a `Map` whose prototype is exactly `Map.prototype` is
  native. A subclass throws `map needs a functor` unless it implements `[MAP]`.
- **Class instances are not records.** A class instance with the same fields as a record is not
  mapped as one, and it is rejected at compile time. Implement `[MAP]` on it.
- **No `ap` or `flatMap` for arrays of records, Maps or plain objects.** They are functors only.
- **Data-last `ap` is generic.** The data-last form `ap(fa)` returns a function of any `Apply` box,
  so `pipe` does not keep the custom type through `ap`. Data-first `ap` keeps it.
- **A stream's end is not mapped.** Only items are.
- **A throw in `map` or `flatMap` on `Either` and `Maybe` propagates.** It is caught only by
  `Stream` and `Task`, which turn it into a failure.
