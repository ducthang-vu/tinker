/*
 * The laws on custom types. Each custom type is a plain class that implements the protocol
 * methods (MAP, AP, CHAIN) and nothing else: no base class and no registration. The library's
 * map, ap and flatMap then work on it, and the laws run against those functions. Malformed
 * implementations must fail the laws, and the failure must name the law and the counterexample.
 *
 * Note: the functor laws (identity and composition) do not catch a map that ignores its function,
 * since such a map is still an identity and composes. The applicative law `map is ap with of`
 * does catch it, and the applicative suite below checks it.
 */
import fc from "fast-check";
import { isDeepStrictEqual } from "node:util";
import { describe, expect, test } from "vitest";
import {
  applicativeLaws,
  type ApplicativeUnderTest,
  functorLaws,
  type FunctorUnderTest,
  type LawCheck,
  monadLaws,
  type MonadUnderTest,
} from "../../testing.ts";
import { AP, CHAIN, flatMap, map, MAP } from "./functor.ts";

const SEED = { seed: 2026, numRuns: 200 };

/** Functions the laws apply: plain results, so each law compares values, not boxes. */
const wrap = (value: unknown): unknown => ({ wrapped: value });
const listed = (value: unknown): unknown => [value];

/** Runs every check of a law set; a failing check throws with its description. */
const runAll = (checks: readonly LawCheck[]): void => {
  for (const [, check] of checks) {
    check();
  }
};

/** The failure message of the first check whose description contains `text`, or undefined. */
const failureOf = (checks: readonly LawCheck[], text: string): string | undefined => {
  for (const [description, check] of checks) {
    if (description.includes(text)) {
      try {
        check();
      } catch (error) {
        return error instanceof Error ? error.message : String(error);
      }
    }
  }
  return undefined;
};

/** Equality of boxes, by their structure: the laws compare custom boxes with this. */
const equalBoxes = (a: unknown, b: unknown): boolean => isDeepStrictEqual(a, b);

/** The identity monad, a custom type that implements the three protocol methods. */
class Id<T> {
  constructor(readonly value: T) {}

  [MAP]<U>(f: (value: T) => U): Id<U> {
    return new Id(f(this.value));
  }

  [AP](fa: Id<unknown>): Id<unknown> {
    return new Id((this.value as (value: unknown) => unknown)(fa.value));
  }

  [CHAIN]<U>(f: (value: T) => Id<U>): Id<U> {
    return f(this.value);
  }
}

/** A malformed functor: its map marks each result, so map of the identity changes the box. */
class Marked<T> {
  constructor(readonly value: T) {}

  [MAP]<U>(f: (value: T) => U): Marked<{ readonly marked: U }> {
    return new Marked({ marked: f(this.value) });
  }

  [AP](fa: Marked<unknown>): Marked<unknown> {
    return new Marked((this.value as (value: unknown) => unknown)(fa.value));
  }

  [CHAIN]<U>(f: (value: T) => Marked<U>): Marked<U> {
    return f(this.value);
  }
}

/** A malformed monad: its chain returns the box unchanged, so flatMap ignores its function. */
class Unchained<T> {
  constructor(readonly value: T) {}

  [MAP]<U>(f: (value: T) => U): Unchained<U> {
    return new Unchained(f(this.value));
  }

  [AP](fa: Unchained<unknown>): Unchained<unknown> {
    return new Unchained((this.value as (value: unknown) => unknown)(fa.value));
  }

  [CHAIN]<U>(f: (value: T) => Unchained<U>): Unchained<U> {
    // The function is ignored on purpose: this is the malformed behaviour under test.
    void f;
    return new Unchained(this.value as unknown as U);
  }
}

/** Generated values: integers, strings and null, the kinds a box may hold. */
const values = fc.oneof(fc.integer(), fc.string(), fc.constant(null));

/** The library's map on an Id, typed as an Id: the library's map returns the box's own type. */
const mapId = <T, U>(box: Id<T>, f: (value: T) => U): Id<U> => map(box, f) as Id<U>;

/** The library's flatMap on an Id, typed as an Id. */
const flatMapId = <T, U>(box: Id<T>, f: (value: T) => Id<U>): Id<U> =>
  flatMap(box, f) as Id<U>;

/** The ap of two Ids, through the AP method each Id implements. */
const apId = (ff: Id<unknown>, fa: Id<unknown>): Id<unknown> => ff[AP](fa);

/** The monad laws of Id, built from the library's functions and the samples given. */
const idMonad = (samples: readonly unknown[]): MonadUnderTest<Id<unknown>, unknown> => ({
  name: "Id",
  samples: samples.map((value) => new Id(value)),
  values: samples,
  of: (value) => new Id(value),
  map: (box, f) => mapId(box, f),
  flatMap: (box, f) => flatMapId(box, f),
  equal: equalBoxes,
  cases: ["Id"],
  successCase: "Id",
  caseOf: () => "Id",
  f: wrap,
  g: listed,
  step: (value) => new Id(wrap(value)),
  nextStep: (value) => new Id(listed(value)),
  functions: [new Id(wrap), new Id(listed)],
  ap: (ff, fa) => apId(ff, fa),
});

describe("a lawful custom monad that implements only the protocol methods", () => {
  test("Functor, Applicative and Monad laws hold on generated values", () => {
    fc.assert(
      fc.property(fc.array(values, { minLength: 1, maxLength: 5 }), (samples) => {
        const functor: FunctorUnderTest<Id<unknown>, unknown> = {
          name: "Id",
          samples: samples.map((value) => new Id(value)),
          map: (box, f) => mapId(box, f),
          equal: equalBoxes,
          f: wrap,
          g: listed,
        };
        runAll(functorLaws(functor));
        runAll(monadLaws(idMonad(samples)));
        const applicative: ApplicativeUnderTest<Id<unknown>> = {
          name: "Id",
          samples: samples.map((value) => new Id(value)),
          functions: [new Id(wrap), new Id(listed)],
          values: samples,
          of: (value) => new Id(value),
          map: (box, f) => mapId(box, f),
          ap: (ff, fa) => apId(ff, fa),
          f: wrap,
          equal: equalBoxes,
        };
        runAll(applicativeLaws(applicative));
      }),
      SEED,
    );
  });

  test("nested composition: an Id of an Id maps and chains through its inner value", () => {
    fc.assert(
      fc.property(fc.integer(), (value) => {
        const nested = new Id(new Id(value));
        const mapped = mapId(nested, (inner: Id<number>) => mapId(inner, wrap));
        expect(equalBoxes(mapped, new Id(new Id(wrap(value)))))
          .toBe(true);
        const chained = flatMapId(nested, (inner: Id<number>) => inner);
        expect(equalBoxes(chained, new Id(value)))
          .toBe(true);
      }),
      SEED,
    );
  });
});

describe("malformed custom implementations fail the laws, and the failure names the law", () => {
  test("a map that marks its results fails the functor identity law, with a counterexample", () => {
    const marked: FunctorUnderTest<Marked<unknown>, unknown> = {
      name: "Marked",
      samples: [new Marked(1), new Marked("two")],
      map: (box, f) => box[MAP](f),
      equal: equalBoxes,
      f: wrap,
      g: listed,
    };
    const failure = failureOf(functorLaws(marked), "map with the identity");
    expect(failure)
      .toMatch(/map\(box, identity\) changed a box/);
    expect(failure)
      .toMatch(/Counterexample: /);
  });

  test("a chain that returns its box unchanged fails the left identity law", () => {
    const unchained: MonadUnderTest<Unchained<unknown>, unknown> = {
      name: "Unchained",
      samples: [new Unchained(1), new Unchained("two")],
      values: [1, "two"],
      of: (value) => new Unchained(value),
      map: (box, f) => box[MAP](f),
      flatMap: (box, f) => box[CHAIN](f),
      equal: equalBoxes,
      cases: ["Unchained"],
      successCase: "Unchained",
      caseOf: () => "Unchained",
      f: wrap,
      g: listed,
      step: (value) => new Unchained(wrap(value)),
      nextStep: (value) => new Unchained(listed(value)),
      functions: [new Unchained(wrap)],
      ap: (ff, fa) => ff[AP](fa),
    };
    const failure = failureOf(monadLaws(unchained), "flatMap left identity");
    expect(failure)
      .toMatch(/flatMap left identity fails/);
    expect(failure)
      .toMatch(/Counterexample: /);
  });

  test("an ap that returns its second box fails the applicative homomorphism law", () => {
    const broken: ApplicativeUnderTest<Id<unknown>> = {
      name: "Id",
      samples: [new Id(1), new Id(2)],
      functions: [new Id(wrap)],
      values: [1, 2],
      of: (value) => new Id(value),
      map: (box, f) => mapId(box, f),
      ap: (_ff, fa) => fa,
      f: wrap,
      equal: equalBoxes,
    };
    expect(failureOf(applicativeLaws(broken), "ap homomorphism"))
      .toMatch(/ap homomorphism fails/);
  });
});
