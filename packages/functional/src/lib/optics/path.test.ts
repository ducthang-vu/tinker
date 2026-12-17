import { inspect, isDeepStrictEqual } from "node:util";
import { describe, expect, expectTypeOf, test } from "vitest";
import { EDGE_VALUES, type LawCheck, lensLaws, optionalLaws } from "../testing/laws.ts";
import { type Maybe, None, Some } from "../types/maybe.ts";
import { isEqual } from "../core/equality.ts";
import { at, each, prop, some } from "./accessors.ts";
import { Iso, Lens, Optional, Traversal } from "./optics.ts";
import { follow, optic, parentOf, path, type Path, present } from "./path.ts";

interface Address {
  readonly city: string;
  readonly zip: string;
}
interface Line {
  readonly id: number;
  readonly qty: number;
}
interface User {
  readonly name: string;
  readonly nickname?: string;
  readonly address: Address;
  readonly spouse: { readonly name: string } | null;
  readonly lines: readonly Line[];
  readonly born: Date;
}

const user: User = {
  name: "Ada",
  address: { city: "Paris", zip: "75001" },
  spouse: null,
  lines: [{ id: 1, qty: 1 }, { id: 2, qty: 5 }],
  born: new Date(0),
};
const married: User = { ...user, nickname: "A", spouse: { name: "Bo" } };
const users: readonly User[] = [user, married, { ...user, lines: [] }];
const texts = ["", "Rome", "Paris"];

const p = path<User>();

/** Runs every check of a law checker, and expects none to throw. */
const expectLawful = (checks: readonly LawCheck[]): void => {
  for (const [description, check] of checks) {
    expect(check, description)
      .not.toThrow();
  }
};

describe("path", () => {
  test("a path of keys is a Lens that reads and writes those keys", () => {
    const city = optic(p.address.city);
    expectTypeOf(city)
      .toEqualTypeOf<Lens<User, string>>();
    expect(city)
      .toBeInstanceOf(Lens);
    expect(city.get(user))
      .toBe("Paris");
    const moved = city.set("Rome", user);
    expect(moved.address)
      .toEqual({ city: "Rome", zip: "75001" });
    expect(moved.lines)
      .toBe(user.lines);
    expect(city.set("Paris", user))
      .toBe(user);
  });

  test("obeys the lens laws", () => {
    expectLawful(lensLaws({
      name: "path address.city",
      optic: optic(p.address.city),
      samples: users,
      values: texts,
      equal: isDeepStrictEqual,
    }));
  });

  test("obeys the lens laws on every edge value, at any depth", () => {
    const deep = path<{ readonly a: { readonly b: { readonly c: unknown } } }>().a.b.c;
    expectLawful(lensLaws({
      name: "path a.b.c",
      optic: optic(deep),
      samples: EDGE_VALUES.map((c) => ({ a: { b: { c } } })),
      values: EDGE_VALUES,
      equal: isDeepStrictEqual,
    }));
  });

  test("the root reads the whole itself", () => {
    const root = optic(p);
    expect(root.get(user))
      .toBe(user);
    expect(root.set(married, user))
      .toBe(married);
  });

  test("the same path is the same object, from any call of path()", () => {
    expect(p.address.city)
      .toBe(p.address.city);
    expect(path<User>().address.city)
      .toBe(p.address.city);
    expect(optic(p.address))
      .toBe(optic(p.address));
  });

  test("a key that may be missing is a Lens on the value or undefined, and set adds it", () => {
    const nickname = optic(p.nickname);
    expectTypeOf(nickname)
      .toEqualTypeOf<Lens<User, string | undefined>>();
    expect(nickname.get(user))
      .toBeUndefined();
    expect(nickname.set("A", user).nickname)
      .toBe("A");
    expect(nickname.set(undefined, user))
      .toBe(user);
    // Setting undefined keeps the key, holding undefined: the same value as a missing key, for
    // TypeScript without exactOptionalPropertyTypes. So the laws compare without such keys.
    const defined = (value: unknown): unknown => (typeof value === "object" && value !== null
      ? Object.fromEntries(Object.entries(value)
          .filter(([, field]) => field !== undefined))
      : value);
    expectLawful(lensLaws({
      name: "path nickname",
      optic: nickname,
      samples: users,
      values: ["", "A", undefined],
      equal: (a, b) => isDeepStrictEqual(defined(a), defined(b)),
    }));
    expect(Object.keys(nickname.set(undefined, married)))
      .toContain("nickname");
  });

  test("keys named like the members of an optic or a promise are keys like any other", () => {
    interface Odd {
      readonly get: number;
      readonly set: number;
      readonly kind: number;
      readonly then: number;
    }
    const odd = path<Odd>();
    const value: Odd = { get: 1, set: 2, kind: 3, then: 4 };
    expect([odd.get, odd.set, odd.kind, odd.then].map((key) => optic(key)
      .get(value)))
      .toEqual([1, 2, 3, 4]);
  });

  test("is not a thenable, so a promise can hold it", async () => {
    await expect(Promise.resolve(p.address))
      .resolves.toBe(p.address);
  });

  test("reads no symbol key of its own data", () => {
    const keyed = p as unknown as Record<symbol, unknown>;
    expect(keyed[Symbol.iterator])
      .toBeUndefined();
    expect(Symbol.iterator in p)
      .toBe(false);
  });

  test("prints as its route", () => {
    expect(String(p))
      .toBe("path()");
    expect(`${p.address.city}`)
      .toBe("path(address.city)");
    expect(inspect(p.address))
      .toBe("path(address)");
    expect(String(follow(p.lines, at<Line>(1)).qty))
      .toBe("path(lines[Optional].qty)");
    expect(String(present(p.spouse).name))
      .toBe("path(spouse?.name)");
    expect(String(follow(p.lines, at<Line>(0))))
      .toBe("path(lines[Optional])");
    expect(String(follow(p.address, prop<Address>()("zip"))))
      .toBe("path(address[Lens])");
  });

  test("offers no key on a list, a value that may be missing, or a leaf", () => {
    // @ts-expect-error a list has no keys on a path: use follow
    void p.lines.length;
    // @ts-expect-error a value that may be null has no keys: use present
    void p.spouse.name;
    // @ts-expect-error a Date is a leaf
    void p.born.getTime;
    // @ts-expect-error a string is a leaf
    void p.name.length;
    expectTypeOf(p.address)
      .toEqualTypeOf<Path<User, Address, "Lens">>();
  });
});

describe("follow", () => {
  const line2 = at<Line>(1);

  test("continues a path with an Optional, which makes the rest an Optional", () => {
    const qty = follow(p.lines, line2).qty;
    expectTypeOf(qty)
      .toEqualTypeOf<Path<User, number, "Optional">>();
    const qtyOptic = optic(qty);
    expect(qtyOptic)
      .toBeInstanceOf(Optional);
    expect(isEqual(qtyOptic.preview(user), Some.of(5)))
      .toBe(true);
    expect(qtyOptic.set(9, user).lines)
      .toEqual([{ id: 1, qty: 1 }, { id: 2, qty: 9 }]);
    const empty = { ...user, lines: [] };
    expect(isEqual(qtyOptic.preview(empty), None.of()))
      .toBe(true);
    expect(qtyOptic.set(9, empty))
      .toBe(empty);
  });

  test("obeys the optional laws", () => {
    expectLawful(optionalLaws({
      name: "path lines[1].qty",
      optic: optic(follow(p.lines, line2).qty),
      samples: users,
      values: [0, 5, 9],
      equal: isDeepStrictEqual,
    }));
    expectLawful(optionalLaws({
      name: "path lines[0]",
      optic: optic(follow(p.lines, at<Line>(0))),
      samples: users,
      values: [{ id: 1, qty: 0 }, { id: 3, qty: 3 }],
      equal: isDeepStrictEqual,
    }));
  });

  test("continues a path with a Lens or an Iso, which keeps it a Lens", () => {
    const upper = Iso.of(
      (text: string) => text.toUpperCase(),
      (text: string) => text.toLowerCase(),
    );
    const shouted = follow(p.address.city, upper);
    expectTypeOf(shouted)
      .toEqualTypeOf<Path<User, string, "Lens">>();
    expect(optic(shouted))
      .toBeInstanceOf(Lens);
    expect(optic(shouted)
      .get(user))
      .toBe("PARIS");
    const zip = follow(p.address, prop<Address>()("zip"));
    expect(optic(zip)
      .get(user))
      .toBe("75001");
  });

  test("a Lens after an Optional keeps the path an Optional", () => {
    const first = follow(follow(p.lines, at<Line>(0)), prop<Line>()("id"));
    expectTypeOf(first)
      .toEqualTypeOf<Path<User, number, "Optional">>();
    expect(optic(first))
      .toBeInstanceOf(Optional);
  });

  test("the same optic object gives the same path, another one a new path", () => {
    expect(follow(p.lines, line2))
      .toBe(follow(p.lines, line2));
    expect(follow(p.lines, at<Line>(1)))
      .not.toBe(follow(p.lines, line2));
  });
});

describe("present", () => {
  const spouseName = present(p.spouse).name;

  test("continues a path when its value is there, as an Optional", () => {
    expectTypeOf(spouseName)
      .toEqualTypeOf<Path<User, string, "Optional">>();
    const name = optic(spouseName);
    expect(isEqual(name.preview(married), Some.of("Bo")))
      .toBe(true);
    expect(isEqual(name.preview(user), None.of()))
      .toBe(true);
    expect(name.set("Cy", married).spouse)
      .toEqual({ name: "Cy" });
  });

  test("never creates the value: writing without it leaves the whole as it is", () => {
    expect(optic(spouseName)
      .set("Cy", user))
      .toBe(user);
    expect(optic(present(p.nickname))
      .set("A", user))
      .toBe(user);
  });

  test("obeys the optional laws, with the value there and missing", () => {
    expectLawful(optionalLaws({
      name: "path spouse?.name",
      optic: optic(spouseName),
      samples: users,
      values: texts,
      equal: isDeepStrictEqual,
    }));
    expectLawful(optionalLaws({
      name: "path nickname?",
      optic: optic(present(p.nickname)),
      samples: users,
      values: texts,
      equal: isDeepStrictEqual,
    }));
  });

  test("gives the same path for the same path", () => {
    expect(present(p.spouse))
      .toBe(present(p.spouse));
  });
});

describe("parentOf", () => {
  test("gives the path a key was made from, and none for the root", () => {
    const city = path<User>().address.city;
    expect(parentOf(city))
      .toBe(path<User>().address);
    expect(parentOf(path<User>().address))
      .toBe(path<User>());
    expect(parentOf(path<User>()))
      .toBeUndefined();
  });

  test("gives the path a follow or present was made from", () => {
    const address = path<User>().address;
    expect(parentOf(follow(address, prop<Address>()("zip"))))
      .toBe(address);
    expect(parentOf(present(path<User>().spouse)))
      .toBe(path<User>().spouse);
  });
});

describe("optic", () => {
  test("returns an optic given to it", () => {
    const lens = prop<User>()("name");
    expect(optic(lens))
      .toBe(lens);
    const optional = at<string>(0);
    expect(optic(optional))
      .toBe(optional);
  });
});

describe("follow into a Traversal", () => {
  test("each makes the path a Traversal, which visits every item in order", () => {
    const items = optic(follow(p.lines, each<Line>()));
    expectTypeOf(items)
      .toEqualTypeOf<Traversal<User, Line>>();
    expect(items)
      .toBeInstanceOf(Traversal);
    expect(items.toArray(user))
      .toEqual(user.lines);
    expect(items.modify((l) => ({ ...l, qty: l.qty + 1 }), user).lines)
      .toEqual([{ id: 1, qty: 2 }, { id: 2, qty: 6 }]);
  });

  test("a key after each reads that key of every item", () => {
    const qty = optic(follow(p.lines, each<Line>()).qty);
    expectTypeOf(qty)
      .toEqualTypeOf<Traversal<User, number>>();
    expect(qty.toArray(user))
      .toEqual([1, 5]);
    expect(qty.set(0, user).lines)
      .toEqual([{ id: 1, qty: 0 }, { id: 2, qty: 0 }]);
  });

  test("setting the value every item already holds returns the same whole", () => {
    const qty = optic(follow(p.lines, each<Line>()).qty);
    const same = { ...user, lines: [{ id: 1, qty: 1 }, { id: 2, qty: 1 }] };
    expect(qty.set(1, same))
      .toBe(same);
  });

  test("a Traversal stays one after an Optional, and a Prism inside it gives its present parts", () => {
    interface Bag {
      readonly items: readonly Maybe<number>[];
    }
    const present = optic(follow(follow(path<Bag>().items, each<Maybe<number>>()), some<number>()));
    expectTypeOf(present)
      .toEqualTypeOf<Traversal<Bag, number>>();
    const bag: Bag = { items: [Some.of(1), None.of(), Some.of(3)] };
    expect(present.toArray(bag))
      .toEqual([1, 3]);
    expect(present.set(0, bag).items)
      .toEqual([Some.of(0), None.of(), Some.of(0)]);
  });

  test("present keeps a Traversal, and reads only the items that are there", () => {
    interface Slot {
      readonly item: Line | null;
    }
    interface Slots {
      readonly slots: readonly Slot[];
    }
    const items = optic(present(follow(path<Slots>().slots, each<Slot>()).item));
    expectTypeOf(items)
      .toEqualTypeOf<Traversal<Slots, Line>>();
    const slots: Slots = { slots: [{ item: { id: 1, qty: 1 } }, { item: null }] };
    expect(items.toArray(slots))
      .toEqual([{ id: 1, qty: 1 }]);
    expect(items.modify((l) => ({ ...l, qty: 9 }), slots).slots)
      .toEqual([{ item: { id: 1, qty: 9 } }, { item: null }]);
  });

  test("a Prism makes the path an Optional, which writes only its own case", () => {
    interface Box {
      readonly value: Maybe<number>;
    }
    const value = optic(follow(path<Box>().value, some<number>()));
    expectTypeOf(value)
      .toEqualTypeOf<Optional<Box, number>>();
    const box: Box = { value: Some.of(3) };
    expect(value.preview(box))
      .toEqual(Some.of(3));
    expect(value.set(4, box).value)
      .toEqual(Some.of(4));
    const empty: Box = { value: None.of() };
    expect(value.set(4, empty))
      .toBe(empty);
  });

  test("prints a Traversal step as its kind", () => {
    expect(String(follow(p.lines, each<Line>()).qty))
      .toBe("path(lines[Traversal].qty)");
  });
});
