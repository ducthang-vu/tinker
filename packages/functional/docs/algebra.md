# Algebra: semigroup, monoid, functor, applicative and monad

These five names are patterns. Each is a set of operations and laws, and a type that has the
operations and obeys the laws can be used with generic code that relies on them. This page says
briefly what each pattern is, what a type must provide, a small example, and which types of the
library have it. For the operations themselves, see [Functor: map, flatMap and ap](functor.md).

```
Semigroup  ── add an empty value ──►  Monoid

Functor  ── add of and ap ──►  Applicative  ── add flatMap ──►  Monad
```

Semigroups and monoids are about **joining values**. Functors, applicatives and monads are about
**boxes that hold values**. The two halves are independent, and they meet at lists (see the end).

## Semigroup

A semigroup is a type `A` with an operation `concat(x, y)`, which returns an `A` and is
**associative**:

`concat(concat(x, y), z)` is the same as `concat(x, concat(y, z))`.

Numbers under `+` are a semigroup: `(1 + 2) + 3` and `1 + (2 + 3)` are both 6. Subtraction is not:
`(5 - 3) - 1` is 1, but `5 - (3 - 1)` is 3, so the grouping changes the result.

In the library, `Semigroup<A>` is an interface with one method, `concat`. It is a dictionary of
values, so a value type needs no class:

```ts
import type { Semigroup } from "@tinker/functional";

const plus: Semigroup<number> = { concat: (x, y) => x + y };
```

No box type of the library is a semigroup by itself. Every monoid below is one.

## Monoid

A monoid is a semigroup with an `empty` value `e`, which joins to nothing: `concat(e, x)` and
`concat(x, e)` are both `x`.

- Integers under `+`, with `0` as the empty value.
- Strings under concatenation, with `""`.
- Lists under appending, with `[]`.

`Monoid<A>` in the library is a semigroup with an `empty`. The ready-made monoids are dictionaries:

| Monoid | Values | Joins with | Empty |
|---|---|---|---|
| `sumMonoid` | `bigint` | `+` | `0n` |
| `productMonoid` | `bigint` | `*` | `1n` |
| `safeIntegerSumMonoid` | `number` (safe integers) | `+` | `0` |
| `safeIntegerProductMonoid` | `number` (safe integers) | `*` | `1` |
| `stringMonoid` | `string` | concatenation | `""` |
| `arrayMonoid<A>()` | lists of `A` | appending | `[]` |
| `allMonoid` | `boolean` | `&&` | `true` |
| `anyMonoid` | `boolean` | `\|\|` | `false` |
| `firstMonoid<A>()` | `Maybe<A>` | keeps the left `Some`, else the right | `None` |
| `lastMonoid<A>()` | `Maybe<A>` | keeps the right `Some`, else the left | `None` |

`fold` joins a list of values with a monoid, starting from its `empty`:

```ts
import { fold, sumMonoid } from "@tinker/functional";

fold(sumMonoid, [1n, 2n, 3n]); // 6n
```

`sumMonoid` uses `bigint`, so its addition is exact. The `number` monoids, `safeIntegerSumMonoid` and
`safeIntegerProductMonoid`, are lawful only while every partial result is a safe integer. The laws
are checked by `monoidLaws` in `@tinker/functional/testing`.

## Functor

A functor is a box, a type constructor `F` (such as an array or a `Maybe`), with a `map`. Given a
function from `A` to `B`, `map` gives an `F<B>` with the same shape. It obeys two laws: mapping with
the identity changes nothing, and mapping with `f` then `g` is the same as mapping once with `g`
after `f`.

```ts
import { map, None, Some } from "@tinker/functional";

map([1, 2, 3], (n: number) => n * 2);          // [2, 4, 6]
map(Some.of(2), (n: number) => n * 10);         // Some(20)
map(None.of<number>(), (n: number) => n * 10);  // None
```

The library's functors are: arrays, `Maybe` (`Some` and `None`), `Either` (`Right` and `Left`),
`Task` (its one result), `Stream` (its items), native `Map`s, and plain records. See
[functor.md](functor.md) for the details of each.

## Applicative

An applicative is a functor with two more operations:

- `of`, which puts a plain value in the box: `of(x)`;
- `ap`, which takes a box holding a function and a box holding a value, and gives the box of the
  function's result: `ap(F<A → B>, F<A>)` is `F<B>`.

`ap` combines two boxes that do not depend on each other. Its laws are the identity, homomorphism,
interchange and composition laws, and `map` must be `ap` with `of`. They are checked by
`applicativeLaws` in `@tinker/functional/testing`.

For a `Maybe`, `ap` gives `Some` only when both boxes are `Some`:

```ts
import { ap, None, Some } from "@tinker/functional";

ap(Some.of((n: number) => n + 2), Some.of(3)); // Some(5)
ap(Some.of((n: number) => n + 2), None.of<number>()); // None
```

For arrays, `ap` is the cartesian product: every function is applied to every value, in order.
`ap([(n: number) => n, (n: number) => n * 10], [1, 2])` is `[1, 2, 10, 20]`.

The library's applicatives are: `Maybe` (the first `None` stops the result), `Either` (the first
`Left` stops it), arrays (cartesian product), `Task` (runs in sequence), and `Stream` (pairs the
items).

## Monad

A monad is an applicative with one more operation, `flatMap`, which takes a box and a function that
returns a box, and gives that box: `flatMap(F<A>, A → F<B>)` is `F<B>`. Its laws:

- **left identity:** `flatMap(of(a), f)` is `f(a)`;
- **right identity:** `flatMap(m, of)` is `m`;
- **associativity:** `flatMap(flatMap(m, f), g)` is `flatMap(m, a => flatMap(f(a), g))`.

`flatMap` is what `map` cannot do. With `map`, a function that returns a box nests the result, as
`map(Some.of(1), (n) => Some.of(n))` gives `Some(Some(1))`. A monad's `flatMap` joins the boxes, so
the result is `Some(1)`.

A common use is a step that can fail. Each step returns an `Either`, and the steps chain, stopping
at the first `Left`:

```ts
import { flatMap, Left, Right, type Either } from "@tinker/functional";

const divide = (a: number, b: number): Either<number, string> =>
  b === 0 ? Left.of("divide by zero") : Right.of(a / b);

flatMap(divide(10, 2), (q) => divide(q, 0)); // Left("divide by zero")
```

The library's monads are: `Maybe`, `Either`, arrays (`flatMap` concatenates the results), `Task`,
and `Stream` (`flatMap` works on the items). A custom type becomes a monad by implementing `[CHAIN]`,
as [functor.md](functor.md) shows.

## How the pieces fit together

Each pattern adds one operation to the one before it, and the laws of the new operation:

- a monoid is a semigroup with an `empty`;
- an applicative is a functor with `of` and `ap`;
- a monad is an applicative with `flatMap`.

A traversal (see [optics](optics.md)) visits every part of a whole in an applicative: its
`traverse` takes the applicative's `of`, `map` and `ap`, and so runs an effect on each part, in
order, and collects the results. Modifying every part is that traversal in the identity applicative,
and listing the parts is it in a monoid of lists.

Monoids and monads are about different things, but they meet at lists. Joining a list of lists
with concatenation (the monoid of lists) gives the same result as flattening it with `flatMap`:

```ts
import { arrayMonoid, fold, flatMap } from "@tinker/functional";

fold(arrayMonoid<number>(), [[1], [2, 3]]); // [1, 2, 3]
flatMap([[1], [2, 3]], (xs) => xs);         // [1, 2, 3]
```

## Which types have which pattern

| Type | Semigroup or monoid | Functor | Applicative | Monad |
|---|---|---|---|---|
| Array | `arrayMonoid` | yes | yes (cartesian product) | yes (`flatMap` concatenates) |
| `Maybe` | `firstMonoid`, `lastMonoid` | yes | yes | yes |
| `Either` | no | yes | yes | yes |
| `Task` | no | yes (one result) | yes (in sequence) | yes |
| `Stream` | no | yes (items) | yes (items) | yes (items) |
| `Map`, records | no | yes | no | no |
| `Emitter` | no | no (map its `stream`) | no | no |

The library exports `Semigroup`, `Monoid`, `Applicative` and `Monad` as types, and the operations as
functions. The applicative and monad dictionaries of each type are built in the tests of the
library (`dictionaries.test.ts`). The law checkers for every pattern are in
`@tinker/functional/testing`: `semigroupLaws`, `monoidLaws`, `functorLaws`, `applicativeLaws` and
`monadLaws`.
