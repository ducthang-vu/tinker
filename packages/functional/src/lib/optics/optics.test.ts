import { isDeepStrictEqual } from "node:util";
import { describe, expect, test } from "vitest";
import {
  EDGE_VALUES,
  isoLaws,
  lensLaws,
  type LawCheck,
  optionalLaws,
  prismLaws,
  traversalLaws,
} from "../testing/laws.ts";
import { Left, type Either, Right } from "../types/either.ts";
import { type Maybe, None, Some } from "../types/maybe.ts";
import { isEqual } from "../core/equality.ts";
import { at, each, left, prop, right, some, values } from "./accessors.ts";
import { compose, Iso, Lens, Optional, Prism, Traversal } from "./optics.ts";

interface Address {
  readonly city: string;
  readonly zip: string;
}
interface User {
  readonly name: string;
  readonly address: Address;
  readonly tags: readonly string[];
}

const user: User = { name: "Ada", address: { city: "Paris", zip: "75001" }, tags: ["a", "b"] };
const users: readonly User[] = [
  user,
  { name: "", address: { city: "", zip: "" }, tags: [] },
  { name: "Bob", address: { city: "Rome", zip: "00100" }, tags: [""] },
];
const texts = ["", " ", "Paris", "Rome", "0", "null"];

/** A lawful Iso: a text and its reverse. */
const reversed = Iso.of(
  (text: string) => [...text].reverse()
    .join(""),
  (text: string) => [...text].reverse()
    .join(""),
);
/** A lawful Iso on records: a city as a one-key record. */
const boxed = Iso.of((city: string) => ({ city }), (box: { readonly city: string }) => box.city);

const address = prop<User>()("address");
const city = prop<Address>()("city");
const firstTag = compose(prop<User>()("tags"), at<string>(0));

/** Runs every check of a law checker, and expects none to throw. */
const expectLawful = (checks: readonly LawCheck[]): void => {
  for (const [description, check] of checks) {
    expect(check, description)
      .not.toThrow();
  }
};

describe("Iso", () => {
  test("to and from convert both ways", () => {
    expect(reversed.to("abc"))
      .toBe("cba");
    expect(reversed.from("cba"))
      .toBe("abc");
  });

  test("obeys the iso laws", () => {
    expectLawful(isoLaws({ name: "reversed", optic: reversed, samples: texts, values: texts }));
  });

  test("as a Lens, obeys the lens laws and keeps the whole when the part is unchanged", () => {
    const lens = reversed.toLens();
    expectLawful(lensLaws({ name: "reversed as a lens", optic: lens, samples: texts, values: texts }));
    expect(lens.set("cba", "abc"))
      .toBe("abc");
    expect(lens.set("xyz", "abc"))
      .toBe("zyx");
  });

  test("as an Optional, always holds its part", () => {
    const optional = reversed.toOptional();
    expect(isEqual(optional.preview("abc"), Some.of("cba")))
      .toBe(true);
    expectLawful(optionalLaws({ name: "reversed as an optional", optic: optional, samples: texts, values: texts }));
  });

  test("modify changes the part through the conversion", () => {
    expect(reversed.modify((part) => part.toUpperCase(), "abc"))
      .toBe("ABC");
  });
});

describe("Lens", () => {
  test("get reads the part and set returns a new whole", () => {
    const name = Lens.of((u: User) => u.name, (name: string, u: User) => ({ ...u, name }));
    expect(name.get(user))
      .toBe("Ada");
    expect(name.set("Eve", user))
      .toEqual({ ...user, name: "Eve" });
    expect(user.name)
      .toBe("Ada");
  });

  test("modify sets the part computed from the current one", () => {
    expect(address.modify((a) => ({ ...a, zip: "75002" }), user).address.zip)
      .toBe("75002");
  });

  test("toLens is the Lens itself", () => {
    expect(address.toLens())
      .toBe(address);
  });

  test("as an Optional, always holds its part and obeys the optional laws", () => {
    const optional = address.toOptional();
    expect(isEqual(optional.preview(user), Some.of(user.address)))
      .toBe(true);
    expectLawful(optionalLaws({
      name: "address as an optional",
      optic: optional,
      samples: users,
      values: users.map((u) => u.address),
      equal: isDeepStrictEqual,
    }));
  });
});

describe("Optional", () => {
  test("modify changes the part when there is one, and keeps the whole otherwise", () => {
    const second = at<number>(1);
    expect(second.modify((n) => n * 10, [1, 2]))
      .toEqual([1, 20]);
    const short = [1];
    expect(second.modify((n) => n * 10, short))
      .toBe(short);
  });

  test("toOptional is the Optional itself", () => {
    const optional = Optional.of((n: number) => Some.of(n), (n: number) => n);
    expect(optional.toOptional())
      .toBe(optional);
  });
});

describe("compose", () => {
  test("two Isos give an Iso that obeys the iso laws", () => {
    const both = compose(reversed, reversed);
    expect(both)
      .toBeInstanceOf(Iso);
    expect(both.to("abc"))
      .toBe("abc");
    expectLawful(isoLaws({ name: "reversed twice", optic: both, samples: texts, values: texts }));
  });

  test("two Lenses give a Lens that obeys the lens laws", () => {
    const userCity = compose(address, city);
    expect(userCity)
      .toBeInstanceOf(Lens);
    expect(userCity.get(user))
      .toBe("Paris");
    expectLawful(lensLaws({
      name: "address.city",
      optic: userCity,
      samples: users,
      values: texts,
      equal: isDeepStrictEqual,
    }));
  });

  test("a set copies only the path to the part, and shares every other branch", () => {
    const moved = compose(address, city)
      .set("Rome", user);
    expect(moved.address.city)
      .toBe("Rome");
    expect(moved.address.zip)
      .toBe("75001");
    expect(moved.tags)
      .toBe(user.tags);
    expect(moved.address)
      .not.toBe(user.address);
  });

  test("setting the part a whole holds returns the same whole, at any depth", () => {
    expect(compose(address, city)
      .set("Paris", user))
      .toBe(user);
    expect(firstTag.set("a", user))
      .toBe(user);
  });

  test("an Iso and a Lens give a Lens, in either order", () => {
    const outer = compose(boxed, prop<{ readonly city: string }>()("city"));
    expect(outer)
      .toBeInstanceOf(Lens);
    expectLawful(lensLaws({ name: "boxed.city", optic: outer, samples: texts, values: texts }));

    const inner = compose(city, reversed);
    expect(inner)
      .toBeInstanceOf(Lens);
    expect(inner.set("emoR", user.address))
      .toEqual({ city: "Rome", zip: "75001" });
    expectLawful(lensLaws({
      name: "city reversed",
      optic: inner,
      samples: users.map((u) => u.address),
      values: texts,
      equal: isDeepStrictEqual,
    }));
  });

  test("a Lens and an Optional give an Optional that obeys the optional laws", () => {
    expect(firstTag)
      .toBeInstanceOf(Optional);
    expect(isEqual(firstTag.preview(user), Some.of("a")))
      .toBe(true);
    expect(isEqual(firstTag.preview(users[1]!), None.of()))
      .toBe(true);
    expectLawful(optionalLaws({
      name: "tags[0]",
      optic: firstTag,
      samples: users,
      values: texts,
      equal: isDeepStrictEqual,
    }));
  });

  test("an Optional and a Lens give an Optional that obeys the optional laws", () => {
    const firstName = compose(at<User>(0), prop<User>()("name"));
    expect(firstName)
      .toBeInstanceOf(Optional);
    expectLawful(optionalLaws({
      name: "[0].name",
      optic: firstName,
      samples: [[], users, [users[2]!]],
      values: texts,
      equal: isDeepStrictEqual,
    }));
  });

  test("an Optional and an Iso give an Optional, in either order", () => {
    const tagReversed = compose(firstTag, reversed);
    expect(tagReversed)
      .toBeInstanceOf(Optional);
    expect(tagReversed.set("x", user).tags)
      .toEqual(["x", "b"]);
    expectLawful(optionalLaws({
      name: "tags[0] reversed",
      optic: tagReversed,
      samples: users,
      values: texts,
      equal: isDeepStrictEqual,
    }));

    const listReversed = compose(Iso.of<readonly string[], readonly string[]>(
      (list: readonly string[]) => list.slice()
        .reverse(),
      (list: readonly string[]) => list.slice()
        .reverse(),
    ), at<string>(0));
    expect(listReversed)
      .toBeInstanceOf(Optional);
    expect(isEqual(listReversed.preview(["a", "b"]), Some.of("b")))
      .toBe(true);
  });

  test("obeys the laws on every edge value as the part", () => {
    const deep = compose(
      prop<{ readonly inner: { readonly value: unknown } }>()("inner"),
      prop<{ readonly value: unknown }>()("value"),
    );
    expectLawful(lensLaws({
      name: "inner.value",
      optic: deep,
      samples: EDGE_VALUES.map((value) => ({ inner: { value } })),
      values: EDGE_VALUES,
      equal: isDeepStrictEqual,
    }));
  });
});

describe("Prism", () => {
  const okay = right<number, string>();
  const failed = left<number, string>();

  test("preview reads the case, review builds it", () => {
    expect(okay.preview(Right.of<number, string>(7)))
      .toEqual(Some.of(7));
    expect(okay.preview(Left.of<string, number>("no")))
      .toEqual(None.of());
    expect(failed.preview(Left.of<string, number>("no")))
      .toEqual(Some.of("no"));
    expect(okay.review(7))
      .toEqual(Right.of<number, string>(7));
  });

  test("set on another case returns the whole unchanged, and set on the same part returns it too", () => {
    const bad = Left.of<string, number>("no");
    const good = Right.of<number, string>(7);
    expect(okay.toOptional()
      .set(8, bad))
      .toBe(bad);
    expect(okay.toOptional()
      .set(7, good))
      .toBe(good);
    expect(okay.toOptional()
      .set(8, good))
      .toEqual(Right.of<number, string>(8));
  });

  test("an Iso is a Prism whose case is always there", () => {
    const boxed = Iso.of((n: number) => n + 1, (n: number) => n - 1)
      .toPrism();
    expect(boxed.preview(1))
      .toEqual(Some.of(2));
    expect(boxed.review(2))
      .toBe(1);
  });

  test("a Prism with a Prism is a Prism; with a Lens it is an Optional", () => {
    const someOfRight = compose(right<Maybe<number>, string>(), some<number>());
    expect(someOfRight.kind)
      .toBe("Prism");
    const lensThenPrism = compose(prop<{ readonly e: Either<number, string> }>()("e"), okay);
    expect(lensThenPrism.kind)
      .toBe("Optional");
    expect(lensThenPrism.preview({ e: Right.of<number, string>(3) }))
      .toEqual(Some.of(3));
  });

  test("modify changes the case it holds, and leaves another case as it is", () => {
    const good = Right.of<number, string>(7);
    const bad = Left.of<string, number>("no");
    expect(okay.modify((n) => n * 2, good))
      .toEqual(Right.of<number, string>(14));
    expect(okay.modify((n) => n * 2, bad))
      .toBe(bad);
    expect(okay.modify((n) => n, good))
      .toBe(good);
  });

  test("two Prisms compose into a Prism, previewing and reviewing through both", () => {
    const someRight = compose(right<Maybe<number>, string>(), some<number>());
    expect(someRight.kind)
      .toBe("Prism");
    const inner = Right.of<Maybe<number>, string>(Some.of(4));
    expect(someRight.preview(inner))
      .toEqual(Some.of(4));
    expect(someRight.preview(Right.of<Maybe<number>, string>(None.of())))
      .toEqual(None.of());
    expect(someRight.review(5))
      .toEqual(Right.of<Maybe<number>, string>(Some.of(5)));
    expectLawful(prismLaws({
      name: "right.some",
      optic: someRight,
      samples: [inner, Right.of<Maybe<number>, string>(None.of()), Left.of<string, Maybe<number>>("x")],
      values: [1, 2],
      equal: isDeepStrictEqual,
    }));
  });

  test("an Iso then a Prism is a Prism", () => {
    const boxed = Iso.of(
      (box: { readonly value: Either<number, string> }) => box.value,
      (value: Either<number, string>) => ({ value }),
    );
    const numberInBox = compose(boxed, right<number, string>());
    expect(numberInBox.kind)
      .toBe("Prism");
    expect(numberInBox.preview({ value: Right.of<number, string>(6) }))
      .toEqual(Some.of(6));
    expect(numberInBox.review(6))
      .toEqual({ value: Right.of<number, string>(6) });
  });

  test("obeys the prism laws", () => {
    expectLawful(prismLaws({
      name: "right",
      optic: okay,
      samples: [Right.of<number, string>(1), Right.of<number, string>(0), Left.of<string, number>("x")],
      values: [0, 1, 2],
      equal: isDeepStrictEqual,
    }));
  });

  test("the prism laws catch a review that is not the inverse of preview", () => {
    const broken = Prism.of<number, number>(() => None.of(), (n) => n);
    expect(() => expectLawful(prismLaws({
      name: "broken",
      optic: broken,
      samples: [1, 2],
      values: [1, 2],
    })))
      .toThrow();
  });
});

describe("Traversal", () => {
  const items = each<number>();
  const doubled = (list: readonly number[]): readonly number[] => items.modify((n) => n * 2, list);

  test("toArray lists the parts in order, and modify changes them all", () => {
    expect(items.toArray([1, 2, 3]))
      .toEqual([1, 2, 3]);
    expect(doubled([1, 2, 3]))
      .toEqual([2, 4, 6]);
    expect(items.toArray([]))
      .toEqual([]);
  });

  test("returns the same list when every item comes back unchanged", () => {
    const list = [1, 2];
    expect(items.modify((n) => n, list))
      .toBe(list);
  });

  test("values traverses the values of a Map and keeps its keys", () => {
    const table = new Map([["a", 1], ["b", 2]]);
    const traversal = values<string, number>();
    expect(traversal.toArray(table))
      .toEqual([1, 2]);
    const changed = traversal.modify((n) => n + 1, table);
    expect([...changed.entries()])
      .toEqual([["a", 2], ["b", 3]]);
    expect(traversal.modify((n) => n, table))
      .toBe(table);
  });

  test("compose gives a Traversal, through a Lens or an Optional", () => {
    const tagsOfUser = compose(prop<{ readonly tags: readonly number[] }>()("tags"), items);
    expect(tagsOfUser.kind)
      .toBe("Traversal");
    expect(tagsOfUser.toArray({ tags: [4, 5] }))
      .toEqual([4, 5]);
    const firstOf = compose(each<readonly number[]>(), at<number>(0));
    expect(firstOf.toArray([[1, 2], [], [3]]))
      .toEqual([1, 3]);
    expect(firstOf.set(9, [[1, 2], [], [3]]))
      .toEqual([[9, 2], [], [9]]);
  });

  test("an Optional, a Prism and a Lens each read as a Traversal", () => {
    expect(at<number>(1)
      .toTraversal()
      .toArray([1, 2]))
      .toEqual([2]);
    expect(at<number>(5)
      .toTraversal()
      .toArray([1, 2]))
      .toEqual([]);
    expect(some<number>()
      .toTraversal()
      .toArray(None.of()))
      .toEqual([]);
    expect(Iso.of((n: number) => n, (n: number) => n)
      .toTraversal()
      .toArray(3))
      .toEqual([3]);
    expect(prop<{ readonly n: number }>()("n")
      .toTraversal()
      .toArray({ n: 4 }))
      .toEqual([4]);
  });

  test("obeys the traversal laws, with zero and several foci", () => {
    expectLawful(traversalLaws({
      name: "each",
      optic: items,
      samples: [[], [1], [1, 2, 3]],
      values: [0, 1, 2],
    }));
    expectLawful(traversalLaws({
      name: "values",
      optic: values<string, number>(),
      samples: [new Map(), new Map([["a", 1], ["b", 2]])],
      values: [0, 1],
      equal: isDeepStrictEqual,
    }));
  });

  test("a traversal that drops a focus breaks the laws", () => {
    const dropping = Traversal.of<number[], number>((app, f, list) => app.of(list.slice(1)));
    expect(() => expectLawful(traversalLaws({
      name: "dropping",
      optic: dropping,
      samples: [[1, 2]],
      values: [0],
    })))
      .toThrow();
  });
});
