/*
 * The prism and traversal laws, property-based: generated wholes and parts, with the cases and
 * the foci of each whole varied. Each property runs the law checkers of
 * `@tinker/functional/testing` and fails with the description of the first law that does not hold.
 */
import fc from "fast-check";
import { describe, test } from "vitest";
import { type LawCheck, optionalLaws, prismLaws, traversalLaws } from "../testing/laws.ts";
import { Left, type Either, Right } from "../types/either.ts";
import { type Maybe, None, Some } from "../types/maybe.ts";
import { each, left, prop, right, some, values } from "./accessors.ts";
import { follow, optic, path } from "./path.ts";
import { compose } from "./optics.ts";

const SEED = { seed: 2026, numRuns: 200 };

/** Runs every check of a law set; a failing check throws with its description. */
const runAll = (checks: readonly LawCheck[]): void => {
  for (const [, check] of checks) {
    check();
  }
};

const arbEither: fc.Arbitrary<Either<number, string>> = fc.oneof(
  fc.integer()
    .map((n) => Right.of<number, string>(n)),
  fc.string()
    .map((s) => Left.of<string, number>(s)),
);

const arbMaybe: fc.Arbitrary<Maybe<number>> = fc.oneof(
  fc.integer()
    .map((n) => Some.of(n)),
  fc.constant(None.of<number>()),
);

const arbList = fc.array(fc.integer(), { maxLength: 6 });

describe("Prism laws, property-based", () => {
  test("right: review-preview, preview-review and the optional laws hold for any Either", () => {
    fc.assert(
      fc.property(
        fc.array(arbEither, { maxLength: 8 }),
        fc.array(fc.integer(), { maxLength: 4 }),
        (samples, parts) => {
          runAll(prismLaws({ name: "right", optic: right<number, string>(), samples, values: parts }));
        }),
      SEED,
    );
  });

  test("left: review-preview, preview-review and the optional laws hold for any Either", () => {
    fc.assert(
      fc.property(
        fc.array(arbEither, { maxLength: 8 }),
        fc.array(fc.string(), { maxLength: 4 }),
        (samples, parts) => {
          runAll(prismLaws({ name: "left", optic: left<number, string>(), samples, values: parts }));
        }),
      SEED,
    );
  });

  test("some: the laws hold for any Maybe", () => {
    fc.assert(
      fc.property(
        fc.array(arbMaybe, { maxLength: 8 }),
        fc.array(fc.integer(), { maxLength: 4 }),
        (samples, parts) => {
          runAll(prismLaws({ name: "some", optic: some<number>(), samples, values: parts }));
        }),
      SEED,
    );
  });
});

describe("Traversal laws, property-based", () => {
  test("each: the laws hold for any list, empty ones included", () => {
    fc.assert(
      fc.property(
        fc.array(arbList, { maxLength: 6 }),
        fc.array(fc.integer(), { maxLength: 3 }),
        (samples, parts) => {
          runAll(traversalLaws({ name: "each", optic: each<number>(), samples, values: parts }));
        }),
      SEED,
    );
  });

  test("values: the laws hold for any Map", () => {
    fc.assert(
      fc.property(
        fc.array(fc.array(fc.tuple(fc.string(), fc.integer()), { maxLength: 5 }), { maxLength: 6 }),
        fc.array(fc.integer(), { maxLength: 3 }),
        (entries, parts) => {
          const samples = entries.map((pairs) => new Map(pairs));
          runAll(traversalLaws({ name: "values", optic: values<string, number>(), samples, values: parts }));
        },
      ),
      SEED,
    );
  });

  test("each composed with some: the laws hold for a list of Maybes", () => {
    const optic = compose(each<Maybe<number>>(), some<number>());
    fc.assert(
      fc.property(
        fc.array(fc.array(arbMaybe, { maxLength: 5 }), { maxLength: 6 }),
        fc.array(fc.integer(), { maxLength: 3 }),
        (samples, parts) => {
          runAll(traversalLaws({ name: "each.some", optic, samples, values: parts }));
        }),
      SEED,
    );
  });

  test("a lens then each: the laws hold for a record of lists", () => {
    const optic = compose(prop<{ readonly items: readonly number[] }>()("items"), each<number>());
    fc.assert(
      fc.property(
        fc.array(arbList, { maxLength: 6 }),
        fc.array(fc.integer(), { maxLength: 3 }),
        (lists, parts) => {
          const samples = lists.map((items) => ({ items }));
          runAll(traversalLaws({ name: "items.each", optic, samples, values: parts }));
        }),
      SEED,
    );
  });
});

interface Item {
  readonly id: number;
  readonly qty: number;
}
interface Bag {
  readonly items: readonly Item[];
}
interface Box {
  readonly value: Maybe<number>;
}

const arbItem: fc.Arbitrary<Item> = fc.record({ id: fc.integer(), qty: fc.integer() });
const arbBag: fc.Arbitrary<Bag> = fc.record({ items: fc.array(arbItem, { maxLength: 5 }) });

describe("Paths into Traversals and Prisms, property-based", () => {
  test("a path through each to a field: the traversal laws hold for any list of items", () => {
    const qtyOfItems = optic(follow(path<Bag>().items, each<Item>()).qty);
    fc.assert(
      fc.property(
        fc.array(arbBag, { maxLength: 6 }),
        fc.array(fc.integer(), { maxLength: 3 }),
        (samples, parts) => {
          runAll(traversalLaws({ name: "items.each.qty", optic: qtyOfItems, samples, values: parts }));
        }),
      SEED,
    );
  });

  test("a path through some: the optional laws hold for any Maybe", () => {
    const valueOfBox = optic(follow(path<Box>().value, some<number>()));
    fc.assert(
      fc.property(
        fc.array(arbMaybe.map((value) => ({ value })), { maxLength: 8 }),
        fc.array(fc.integer(), { maxLength: 4 }),
        (samples, parts) => {
          runAll(optionalLaws({ name: "value.some", optic: valueOfBox, samples, values: parts }));
        }),
      SEED,
    );
  });
});
