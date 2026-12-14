# Monoid and semigroup

A semigroup is a way to join two values into one, in an order that does not matter for grouping.
A monoid is a semigroup with a value that joins to nothing. They describe how to combine
results, totals, lists and flags, with no box involved: a `Monoid` is a dictionary of values, and
`fold` joins a list of them. Source: [`src/lib/algebra/monoid.ts`](../src/lib/algebra/monoid.ts).

- [Semigroup: a join that groups freely](#semigroup-a-join-that-groups-freely)
- [Monoid: a join with an empty value](#monoid-a-join-with-an-empty-value)
- [`fold`: joining a list](#fold-joining-a-list)
- [The ready-made monoids](#the-ready-made-monoids)
- [Writing a monoid](#writing-a-monoid)
- [The laws, checked](#the-laws-checked)
- [Limits](#limits)

## Semigroup: a join that groups freely

A semigroup is a type `A` with an operation `concat(x, y)` that returns an `A`, and that is
**associative**: `concat(concat(x, y), z)` is the same as `concat(x, concat(y, z))`. So a long
sequence can be joined in any grouping, and the result is the same.

Numbers under `+` are a semigroup, and so are strings under concatenation. Subtraction is not:
`(5 - 3) - 1` is 1, but `5 - (3 - 1)` is 3.

In the library, `Semigroup<A>` is an interface with one method, `concat`. It is a dictionary, so a
type needs no class:

```ts
import type { Semigroup } from "@tinker/functional";

const longest: Semigroup<string> = {
  concat: (x, y) => (y.length > x.length ? y : x),
};
```

`longest` joins two strings into the longer one. When two have the same length it keeps the left one,
so it keeps the leftmost longest string, and that is the same in every grouping.

## Monoid: a join with an empty value

A monoid is a semigroup with an `empty` value `e`, which joins to nothing: `concat(e, x)` and
`concat(x, e)` are both `x`.

- Integers under `+`, with `0`: `0 + x` and `x + 0` are `x`.
- Strings under concatenation, with `""`.
- Lists under appending, with `[]`.
- Booleans under `&&`, with `true`.

`Monoid<A>` is the library's interface: a semigroup with an `empty` property.

```ts
import type { Monoid } from "@tinker/functional";

const total: Monoid<number> = {
  concat: (x, y) => x + y,
  empty: 0,
};
```

The empty value is what a fold of nothing gives. It is also what lets a monoid combine an optional
value with a value that is always there, with no special case.

## `fold`: joining a list

`fold(monoid, values)` joins a list with the monoid's `concat`, starting from its `empty`. An empty
list gives `empty`:

```ts
import { fold, sumMonoid } from "@tinker/functional";

fold(sumMonoid, [1n, 2n, 3n]); // 6n
fold(sumMonoid, []);           // 0n
```

For a lawful monoid, the grouping does not change the result, so `fold` may be parallelised, or
split in two and joined, with the same answer.

## The ready-made monoids

The library exports these monoids as dictionaries:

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

`sumMonoid` and `productMonoid` use `bigint`, so their arithmetic is exact and associative for any
values. The `number` versions, `safeIntegerSumMonoid` and `safeIntegerProductMonoid`, are lawful
only for safe integers: a partial result within `Number.MAX_SAFE_INTEGER` in absolute value. Past
that the arithmetic rounds, and the grouping can change the result: `(2 ** 27 + 1) * (2 ** 27 + 1)`
times `(2 ** 27 + 5)` gives a different number from `(2 ** 27 + 1)` times the product of the other
two. A monoid over floats is not associative for every value, so there is no ready-made one.

Each of the others gives an answer about the whole list:

```ts
import { allMonoid, anyMonoid, arrayMonoid, fold, firstMonoid, lastMonoid, None, Some } from "@tinker/functional";

fold(allMonoid, [true, false]);    // false: not every value is true
fold(anyMonoid, [false, true]);    // true: some value is true

fold(arrayMonoid<number>(), [[1], [2, 3]]);  // [1, 2, 3]

fold(firstMonoid<number>(), [None.of<number>(), Some.of(1), Some.of(2)]); // Some(1)
fold(lastMonoid<number>(), [Some.of(1), Some.of(2), None.of<number>()]);  // Some(2)
```

`firstMonoid` and `lastMonoid` are the way to combine a list of optional values: the first present
one, or the last one. Both are dictionaries over `Maybe`, not `Maybe` methods.

## Writing a monoid

A type of your own becomes a monoid by giving its `concat` and its `empty`. Nothing else is needed:

```ts
import { fold, type Monoid } from "@tinker/functional";

interface Stats {
  readonly count: number;
  readonly max: number;
}

const stats: Monoid<Stats> = {
  concat: (x, y) => ({ count: x.count + y.count, max: Math.max(x.max, y.max) }),
  empty: { count: 0, max: -Infinity },
};

fold(stats, [{ count: 1, max: 4 }, { count: 2, max: 9 }]); // { count: 3, max: 9 }
```

Two things must hold, and the library cannot check them for you. `concat` must be associative. And
`empty` must be the identity of `concat`: `Math.max` with `-Infinity` is, since `-Infinity` is less
than every value. A `concat` that averages two numbers is not associative, so it cannot be a monoid.

## The laws, checked

`@tinker/functional/testing` checks a semigroup and a monoid. Each checker returns `[description,
check]` pairs, so any test framework runs them:

```ts
import { test } from "vitest";
import { sumMonoid } from "@tinker/functional";
import { monoidLaws, semigroupLaws } from "@tinker/functional/testing";

const samples = [0n, 1n, -2n, 10n];

for (const [description, check] of monoidLaws({ name: "sum", samples, monoid: sumMonoid })) {
  test(description, check);
}

for (const [description, check] of semigroupLaws({ name: "sum", samples, semigroup: sumMonoid })) {
  test(description, check);
}
```

`semigroupLaws` checks associativity, and `monoidLaws` also checks that `empty` is the identity on
both sides. Every triple of the samples is checked, so keep the list short.

## Limits

- **No `Semigroup` or `Monoid` method on the library's types.** `Maybe`, `Either` and the arrays do
  not have a `concat`. Use one of the dictionaries above.
- **The `number` monoids are lawful for safe integers only.** `safeIntegerSumMonoid` and
  `safeIntegerProductMonoid` are associative only while every partial result stays within
  `Number.MAX_SAFE_INTEGER`. `fold` over a long list can leave that range even when each step is
  checked, so use the `bigint` monoids when the values or their count may be large.
- **The library cannot check a monoid's laws for you.** `monoidLaws` checks the samples you give,
  not every value.
- **No `combine` for records.** A record of monoids is joined by writing its `concat` by hand, as
  `Stats` does above.
