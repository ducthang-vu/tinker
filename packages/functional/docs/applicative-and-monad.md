# Applicative and monad

An applicative is a functor that can combine boxes that do not depend on each other. A monad is an
applicative that can make the next box depend on the value of the last one. Both are defined by
operations and laws, and this page gives the operations as the library states them, the laws the
library checks, and how to write a dictionary for a box family. For the plain definitions and the
examples, see [Algebra](algebra.md), and for `map`, `flatMap` and `ap` as functions, see
[Functor](functor.md).

- [Applicative: `of` and `ap`](#applicative-of-and-ap)
- [Monad: `flatMap`](#monad-flatmap)
- [Dictionaries](#dictionaries)
- [The laws, checked](#the-laws-checked)
- [A custom monad](#a-custom-monad)
- [Limits](#limits)

## Applicative: `of` and `ap`

An applicative has three operations, and they must agree with the box's own protocol:

- `of(x)` puts a plain value in a box;
- `map(box, f)` maps the value, and is the box's MAP;
- `ap(ff, fa)` applies the function held in `ff` to the value in `fa`, and is the box's AP.

`ap` is the operation that makes an applicative more than a functor. It combines two boxes
without one depending on the other's value. For a `Maybe`, both must be `Some` for the result to be
`Some`:

```ts
import { ap, None, Some } from "@tinker/functional";

const add = (a: number) => (b: number) => a + b;

ap(Some.of(add(2)), Some.of(3));          // Some(5)
ap(Some.of(add(2)), None.of<number>());   // None
```

Because the function is curried, `ap` can supply one argument at a time, so it combines any number
of independent boxes:

```ts
ap(ap(Some.of(add), Some.of(2)), Some.of(3)); // Some(5)
```

For an array, `ap` is the cartesian product: each function is applied to each value, in order.
`ap([(n: number) => n, (n: number) => n * 10], [1, 2])` is `[1, 2, 10, 20]`.

For `Task`, `ap` runs the two tasks in sequence. For `Stream`, it pairs the items: each function item
with each value item. The library's `ap` does not run anything in parallel.

## Monad: `flatMap`

A monad adds `flatMap`, which takes a box and a function that returns a box:

`flatMap(box, f)` is the box that `f` makes of the value in `box`, joined into one box: `flatMap`
of a `Some` runs `f` and gives its `Some` or `None`, and of a `None` gives `None`.

`ap` and `flatMap` must agree: `ap(mf, mx)` is `flatMap(mf, (f) => map(mx, f))`. A monad has both
operations, and they give the same result for the same boxes.

`flatMap` is what separates a monad from an applicative. An applicative combines boxes that are
known in advance. A monad chooses the second box from the value of the first, as in a lookup that
depends on an earlier step:

```ts
import { flatMap, Left, Right, type Either } from "@tinker/functional";

const findUser = (id: number): Either<{ readonly teamId: number }, string> =>
  id === 1 ? Right.of({ teamId: 10 }) : Left.of(`no user ${id}`);

const findTeam = (teamId: number): Either<{ readonly name: string }, string> =>
  teamId === 10 ? Right.of({ name: "core" }) : Left.of(`no team ${teamId}`);

flatMap(findUser(1), (user) => findTeam(user.teamId)); // Right({ name: "core" })
flatMap(findUser(2), (user) => findTeam(user.teamId)); // Left("no user 2")
```

The second lookup needs the first one's value, so `ap` cannot write it; `flatMap` can.

## Dictionaries

When code is generic over a box family, it takes the family's operations as a dictionary. An
`Applicative<F>` holds `of`, `map` and `ap`. A `Monad<F>` adds `flatMap`. A dictionary is a plain
object, so no class is needed:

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

`MaybeK` is the **witness** of `Maybe`: a type-only name for the family, so that `Applicative<MaybeK>`
means the family of `Maybe`s. A witness is a type, not a value. The families have witnesses too:
`EitherK<E>` for `Either` with error type `E`, `StreamK<R, E>` and `TaskK<E>` for streams and tasks,
and `ArrayK` for arrays.

The dictionary of a family must agree with the box's own protocol: `map(box, f)` must be the box's
MAP, and `ap(ff, fa)` its AP. The laws below check that they do.

Generic code takes the dictionary, and does not name the box:

```ts
import { type Applicative, type Kind, type Kind1 } from "@tinker/functional";

const twice = <F extends Kind1>(app: Applicative<F>, box: Kind<F, number>): Kind<F, number> =>
  app.ap(app.of((n: number) => n * 2), box);
```

Because `Kind<F, A>` gives the box of a family, `twice(maybeApplicative, Some.of(4))` is `Some(8)`.

## The laws, checked

The library checks each law in `@tinker/functional/testing`. Each checker returns `[description,
check]` pairs, so any test framework runs them:

```ts
import { test } from "vitest";
import { ap, map, None, Some, type Maybe } from "@tinker/functional";
import { applicativeLaws, type ApplicativeUnderTest } from "@tinker/functional/testing";

const mapMaybe = (box: Maybe<unknown>, f: (value: unknown) => unknown): Maybe<unknown> => map(box, f);

// The checker gives one box type to both arguments, so the function's box is cast to a box of functions.
const apMaybe = (ff: Maybe<unknown>, fa: Maybe<unknown>): Maybe<unknown> =>
  ap(ff as Maybe<(value: unknown) => unknown>, fa);

const maybeUnderTest: ApplicativeUnderTest<Maybe<unknown>> = {
  name: "Maybe",
  samples: [Some.of(1), None.of()],
  functions: [Some.of((n: unknown) => `${n}!`), None.of()],
  values: [1, "a", null],
  of: (value) => Some.of(value),
  map: mapMaybe,
  ap: apMaybe,
  f: (n) => `${n}!`,
};

for (const [description, check] of applicativeLaws(maybeUnderTest)) {
  test(description, check);
}
```

The applicative laws are:

- **identity:** `ap(of(id), v)` is `v`;
- **homomorphism:** `ap(of(f), of(x))` is `of(f(x))`;
- **interchange:** `ap(u, of(y))` is `ap(of(f => f(y)), u)`;
- **composition:** `ap(ap(ap(of(compose), u), v), w)` is `ap(u, ap(v, w))`;
- **`map` is `ap` with `of`:** `map(x, f)` is `ap(of(f), x)`.

`monadLaws` checks the functor laws, the three chain laws of `flatMap` (left identity, right identity
and associativity), and that `ap` agrees with `flatMap`. A box that fails one law fails its check,
and the failure names the law and a counterexample.

## A custom monad

A type that is not in the library becomes a monad by implementing the protocol methods. The
[functor page](functor.md) has the full example. It needs `[MAP]`, `[CHAIN]` and, for `ap`, `[AP]`,
plus the optional `KIND` witness that keeps its type through `map` and `flatMap`.

Its dictionary is then written the same way as for `Maybe`:

```ts
const identityApplicative: Applicative<IdentityK> = {
  of: (value) => new Identity(value),
  map: (box, f) => map(box, f),
  ap: (ff, fa) => ap(ff, fa),
};
```

and its laws are checked with the same helpers.

## Limits

- **The library exports no ready-made applicative or monad dictionaries.** The `Maybe`, `Either`,
  array, `Task` and `Stream` dictionaries are built in the library's tests, so you write yours from
  the examples above. (The monoids of [Monoid](monoid.md) are exported, but they are not
  applicatives.)
- **`ap` for arrays is the cartesian product, not a zip.** To pair the items of two arrays
  position by position, use a `map` over one of them.
- **The data-last `ap` is generic.** Its type is not the custom type, so a custom monad is clearest
  in the data-first form.
- **A monad's laws are checked on the samples you give.** They do not prove the laws for every
  value: pick samples that include the failure and the nested cases.
