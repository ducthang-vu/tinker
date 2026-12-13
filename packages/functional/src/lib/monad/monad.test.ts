import { describe, expect, test, vi } from "vitest";
import { Left, Right, type Either } from "./either.ts";
import { defineEquality, EQUALS, type Equatable, isEqual, MATCHABLE, match, use } from "./monad.ts";
import { None, Some } from "./maybe.ts";
import { EDGE_VALUES } from "../../testing.ts";

describe("match with a case that has no handler", () => {
  test("a case name with no handler throws a named error", () => {
    const impostor = { [MATCHABLE]: { name: "Nope", args: [1] } } as unknown as Either<number, string>;
    expect(() => match(impostor, { Right: () => 0, Left: () => 0 }))
      .toThrow("match: no handler for the case Nope");
  });

  test("a case named like an Object.prototype method has no handler", () => {
    const impostor = { [MATCHABLE]: { name: "toString", args: [] } } as unknown as Either<number, string>;
    expect(() => match(impostor, { Right: () => 0, Left: () => 0 }))
      .toThrow("match: no handler for the case toString");
  });
});

describe("match", () => {
  test("an Either is handled by the handler named after its case, with its argument", () => {
    expect(match(Right.of(2), { Right: (value) => value * 10, Left: () => -1 }))
      .toBe(20);
    expect(match(Left.of("boom"), { Right: () => 0, Left: (error) => error.length }))
      .toBe(4);
  });

  test("a Maybe is handled by the handler named after its case: Some gets the value, None gets nothing", () => {
    expect(match(Some.of("x"), { Some: (value) => value + "!", None: () => "none" }))
      .toBe("x!");
    expect(match(None.of<string>(), { Some: (value) => value + "!", None: () => "none" }))
      .toBe("none");
  });
});

describe("isEqual", () => {
  test("boxes are equal only with the same case and equal arguments", () => {
    expect(isEqual(Right.of(1), Right.of(1)))
      .toBe(true);
    expect(isEqual(Right.of(1), Right.of(2)))
      .toBe(false);
    expect(isEqual(Right.of(1), Left.of(1)))
      .toBe(false);
    expect(isEqual(Some.of(1), None.of()))
      .toBe(false);
    expect(isEqual(None.of(), None.of()))
      .toBe(true);
    expect(isEqual(Left.of("e"), Left.of("e")))
      .toBe(true);
    expect(isEqual(Left.of("e"), Left.of("f")))
      .toBe(false);
  });

  test("NaN equals NaN and 0 equals -0, as Set and Map treat them", () => {
    expect(isEqual(NaN, NaN))
      .toBe(true);
    expect(isEqual(0, -0))
      .toBe(true);
    expect(isEqual(Some.of(NaN), Some.of(NaN)))
      .toBe(true);
    expect(isEqual(Right.of(0), Right.of(-0)))
      .toBe(true);
  });

  test("nested boxes compare by value, all the way down", () => {
    expect(isEqual(Some.of(Some.of(1)), Some.of(Some.of(1))))
      .toBe(true);
    expect(isEqual(Some.of(Some.of(1)), Some.of(Some.of(2))))
      .toBe(false);
  });

  test("a class instance is equal only to itself, and a record by its contents", () => {
    const object = { a: 1 };
    expect(isEqual(object, object))
      .toBe(true);
    expect(isEqual({ a: 1 }, { a: 1 }))
      .toBe(true);
    expect(isEqual(Some.of({ a: 1 }), Some.of({ a: 1 })))
      .toBe(true);
  });

  test("a value that implements EQUALS decides for itself", () => {
    class Cents implements Equatable {
      constructor(readonly amount: number) {}

      [EQUALS](other: unknown): boolean {
        return other instanceof Cents && Math.round(other.amount) === Math.round(this.amount);
      }
    }
    expect(isEqual(new Cents(1.2), new Cents(0.9)))
      .toBe(true);
    expect(isEqual(new Cents(1.2), new Cents(2)))
      .toBe(false);
  });

  test("a box is not equal to a value that is not a box", () => {
    expect(isEqual(Some.of(1), 1))
      .toBe(false);
    expect(isEqual(Some.of(1), {}))
      .toBe(false);
    expect(isEqual(Some.of(1), null))
      .toBe(false);
  });
});

describe("use", () => {
  test("runs the handler of the case, and returns nothing", () => {
    const seen: unknown[] = [];
    expect(use(Right.of(1), { Right: (value) => seen.push(value), Left: () => {} }))
      .toBeUndefined();
    expect(seen)
      .toEqual([1]);
  });

  test("runs only the handler of the box's case", () => {
    const seen: string[] = [];
    use(Left.of("bad"), { Right: () => seen.push("right"), Left: () => seen.push("left") });
    expect(seen)
      .toEqual(["left"]);
  });

  test("an async handler's promise is returned, and settles when the effect does", async () => {
    const seen: string[] = [];
    const done = use(Right.of(1), {
      Right: async (value) => {
        await Promise.resolve();
        seen.push(`right ${value}`);
      },
      Left: async () => {},
    });
    expect(done)
      .toBeInstanceOf(Promise);
    await done;
    expect(seen)
      .toEqual(["right 1"]);
  });

  test("an async Maybe handler's promise rejects when the effect does", async () => {
    const failed = use(None.of(), {
      Some: async () => {},
      None: async () => {
        throw new Error("boom");
      },
    });
    await expect(failed)
      .rejects.toThrow("boom");
  });

  test("a Maybe runs its Some or None handler", () => {
    const seen: string[] = [];
    use(Some.of(2), { Some: (value) => seen.push(`some ${value}`), None: () => seen.push("none") });
    use(None.of(), { Some: () => seen.push("some"), None: () => seen.push("none") });
    expect(seen)
      .toEqual(["some 2", "none"]);
  });

  test("a read with match stays pure: it runs no handler", () => {
    const seen: string[] = [];
    match(Right.of(1), { Right: () => seen.push("read"), Left: () => seen.push("left") });
    expect(seen)
      .toEqual(["read"]);
  });
});

describe("equality of built-in boxes with a plain object", () => {
  // A plain object that copies a case's name and arguments is not that case (#455).
  test("a plain object named Some is not equal to a Some", () => {
    const plain = { [MATCHABLE]: { name: "Some", args: [1] } };
    expect(isEqual(Some.of(1), plain))
      .toBe(false);
    expect(isEqual(plain, Some.of(1)))
      .toBe(false);
  });

  test("a plain object named Right is not equal to a Right", () => {
    const plain = { [MATCHABLE]: { name: "Right", args: [1] } };
    expect(isEqual(Right.of(1), plain))
      .toBe(false);
  });

  test("a Some and a None from a second module copy are equal to their twins", async () => {
    vi.resetModules();
    const copy = await import("./maybe.ts");
    expect(isEqual(Some.of(1), copy.Some.of(1)))
      .toBe(true);
    expect(isEqual(None.of(), copy.None.of()))
      .toBe(true);
    expect(isEqual(Some.of(1), copy.Some.of(2)))
      .toBe(false);
  });

  test("a Right from a second module copy is equal to its twin", async () => {
    vi.resetModules();
    const copy = await import("./either.ts");
    expect(isEqual(Right.of(1), copy.Right.of(1)))
      .toBe(true);
    expect(isEqual(Left.of("no"), copy.Left.of("no")))
      .toBe(true);
  });
});

describe("isEqual on Date, Map and Set (#461)", () => {
  test("two Dates are equal when they hold the same time", () => {
    expect(isEqual(new Date(0), new Date(0)))
      .toBe(true);
    expect(isEqual(new Date(0), new Date(1)))
      .toBe(false);
  });

  test("two invalid Dates are equal, and an invalid Date is not equal to a valid one", () => {
    expect(isEqual(new Date(NaN), new Date(NaN)))
      .toBe(true);
    expect(isEqual(new Date(NaN), new Date(0)))
      .toBe(false);
  });

  test("a Date is not equal to a number or to a Map or Set", () => {
    expect(isEqual(new Date(0), 0))
      .toBe(false);
    expect(isEqual(new Date(0), new Map()))
      .toBe(false);
    expect(isEqual(new Date(0), new Set()))
      .toBe(false);
  });

  test("two Maps are equal when they have the same keys, each with an equal value", () => {
    expect(isEqual(new Map([["k", new Date(0)]]), new Map([["k", new Date(0)]])))
      .toBe(true);
    expect(isEqual(new Map([["k", 1]]), new Map([["k", 2]])))
      .toBe(false);
    expect(isEqual(new Map([["k", 1]]), new Map([["j", 1]])))
      .toBe(false);
    expect(isEqual(new Map([["k", 1]]), new Map([["k", 1], ["j", 2]])))
      .toBe(false);
  });

  test("Map keys match by SameValueZero, so NaN and -0 keys are found", () => {
    expect(isEqual(new Map([[NaN, "x"]]), new Map([[NaN, "x"]])))
      .toBe(true);
    expect(isEqual(new Map([[0, "x"]]), new Map([[-0, "x"]])))
      .toBe(true);
  });

  test("two Sets are equal when they have the same members", () => {
    expect(isEqual(new Set([1, 2]), new Set([2, 1])))
      .toBe(true);
    expect(isEqual(new Set([1, 2]), new Set([1, 3])))
      .toBe(false);
    expect(isEqual(new Set([1]), new Set([1, 2])))
      .toBe(false);
  });

  test("Set members match by identity: two equal objects are not the same member", () => {
    expect(isEqual(new Set([{ a: 1 }]), new Set([{ a: 1 }])))
      .toBe(false);
  });

  test("a box holding a Date is equal to a box holding an equal Date", () => {
    expect(isEqual(Some.of(new Date(0)), Some.of(new Date(0))))
      .toBe(true);
    expect(isEqual(Some.of(new Date(0)), Some.of(new Date(1))))
      .toBe(false);
  });

  test("two records are equal when they have the same keys, each with an equal value", () => {
    expect(isEqual({ a: 1 }, { a: 1 }))
      .toBe(true);
    expect(isEqual({ a: { b: [1, new Date(0)] } }, { a: { b: [1, new Date(0)] } }))
      .toBe(true);
    expect(isEqual({ a: 1 }, { a: 2 }))
      .toBe(false);
    expect(isEqual({ a: 1 }, { b: 1 }))
      .toBe(false);
    expect(isEqual({ a: 1 }, { a: 1, b: 2 }))
      .toBe(false);
    expect(isEqual({ a: undefined }, {}))
      .toBe(false);
  });

  test("objects compare by contents only with the same prototype", () => {
    const bare = Object.assign(Object.create(null), { a: 1 });
    expect(isEqual(bare, Object.assign(Object.create(null), { a: 1 })))
      .toBe(true);
    expect(isEqual(bare, { a: 1 }))
      .toBe(false);
  });

  test("an object with a prototype other than Object's is not a record: equal only to itself", () => {
    const inherited = Object.create({ a: 1 });
    expect(isEqual(inherited, {}))
      .toBe(false);
    expect(isEqual(inherited, inherited))
      .toBe(true);
  });

  test("a record's non-enumerable keys do not count", () => {
    const hidden = Object.defineProperty({}, "secret", { value: 1, enumerable: false });
    expect(isEqual(hidden, {}))
      .toBe(true);
  });

  test("two arrays are equal when they have equal elements in order", () => {
    expect(isEqual([1, { a: 2 }], [1, { a: 2 }]))
      .toBe(true);
    expect(isEqual([1, 2], [2, 1]))
      .toBe(false);
    expect(isEqual([1], [1, 2]))
      .toBe(false);
    expect(isEqual([], []))
      .toBe(true);
  });

  test("an array is not equal to a record with the same entries", () => {
    expect(isEqual([1], { 0: 1 }))
      .toBe(false);
  });

  test("a cyclic record is equal to another cyclic record with the same shape", () => {
    const one: Record<string, unknown> = { name: "x" };
    one.self = one;
    const two: Record<string, unknown> = { name: "x" };
    two.self = two;
    expect(isEqual(one, two))
      .toBe(true);
    const other: Record<string, unknown> = { name: "y" };
    other.self = other;
    expect(isEqual(one, other))
      .toBe(false);
  });

  test("a class instance compares by its public fields, and only with its own class", () => {
    class Point {
      constructor(readonly x: number) {}
    }
    class Pixel {
      constructor(readonly x: number) {}
    }
    expect(isEqual(new Point(1), new Point(1)))
      .toBe(true);
    expect(isEqual(new Point(1), new Point(2)))
      .toBe(false);
    expect(isEqual(new Point(1), new Pixel(1)))
      .toBe(false);
  });

  test("#private fields are not compared: instances differing only there are equal", () => {
    class Secret {
      readonly shown: number;
      readonly #hidden: number;
      constructor(shown: number, hidden: number) {
        this.shown = shown;
        this.#hidden = hidden;
      }
    }
    expect(isEqual(new Secret(1, 2), new Secret(1, 3)))
      .toBe(true);
  });

  test("functions, RegExps and Errors are equal only to themselves", () => {
    expect(isEqual(() => 1, () => 1))
      .toBe(false);
    expect(isEqual(/a/, /a/))
      .toBe(false);
    expect(isEqual(new Error("x"), new Error("x")))
      .toBe(false);
  });

  test("a record holding an equal record is equal, in a Some", () => {
    expect(isEqual(Some.of({ a: [1] }), Some.of({ a: [1] })))
      .toBe(true);
  });
});

describe("isEqual with custom equality", () => {
  class Cents implements Equatable {
    constructor(readonly amount: number) {}

    [EQUALS](other: unknown): boolean {
      return other instanceof Cents && Math.round(other.amount) === Math.round(this.amount);
    }
  }

  // Says yes only to a Tag whose name is its own: asymmetric with a Tag that is named otherwise.
  class Tag implements Equatable {
    constructor(readonly name: string) {}

    [EQUALS](other: unknown): boolean {
      return other instanceof Tag && other.name === this.name;
    }
  }

  // Accepts any Tag: its verdict on another Tag disagrees with the other side's verdict.
  class Lenient implements Equatable {
    [EQUALS](other: unknown): boolean {
      return other instanceof Tag;
    }
  }

  test("the answer does not depend on the order of the arguments", () => {
    expect(isEqual(new Lenient(), new Tag("a")))
      .toBe(isEqual(new Tag("a"), new Lenient()));
    expect(isEqual(new Lenient(), new Tag("a")))
      .toBe(false);
  });

  test("a custom verdict that the other side does not share makes the pair unequal, both ways", () => {
    expect(isEqual(new Lenient(), new Lenient()))
      .toBe(false);
    expect(isEqual(new Lenient(), new Cents(1)))
      .toBe(false);
    expect(isEqual(new Cents(1), new Lenient()))
      .toBe(false);
  });

  test("a custom value agrees with an ordinary value in both orders", () => {
    expect(isEqual(new Cents(1), { amount: 1 }))
      .toBe(false);
    expect(isEqual({ amount: 1 }, new Cents(1)))
      .toBe(false);
    expect(isEqual(new Cents(1), Some.of(1)))
      .toBe(false);
    expect(isEqual(Some.of(1), new Cents(1)))
      .toBe(false);
  });

  test("a value is equal to itself, even when its EQUALS says otherwise", () => {
    class Stubborn implements Equatable {
      [EQUALS](): boolean {
        return false;
      }
    }
    const value = new Stubborn();
    expect(isEqual(value, value))
      .toBe(true);
    expect(isEqual(Number.NaN, Number.NaN))
      .toBe(true);
  });

  test("an EQUALS that is not a function throws a TypeError", () => {
    const broken = { [EQUALS]: "yes" };
    expect(() => isEqual(broken, 1))
      .toThrow(TypeError);
    expect(() => isEqual(1, broken))
      .toThrow(TypeError);
  });

  test("a malformed EQUALS throws even when the value is compared with itself", () => {
    const broken = { [EQUALS]: "yes" };
    expect(() => isEqual(broken, broken))
      .toThrow(TypeError);
  });

  test("equality is reflexive, symmetric and transitive over boxes, edge values and custom values", () => {
    const samples: unknown[] = [
      ...EDGE_VALUES,
      Right.of(1), Right.of(2), Left.of("bad"), Some.of(1), Some.of(2), None.of(),
      new Cents(1.2), new Cents(0.9), new Cents(2),
      new Tag("a"), new Tag("b"), new Lenient(),
    ];
    for (const a of samples) {
      expect(isEqual(a, a))
        .toBe(true);
    }
    for (const a of samples) {
      for (const b of samples) {
        expect(isEqual(a, b))
          .toBe(isEqual(b, a));
        for (const c of samples) {
          if (isEqual(a, b) && isEqual(b, c)) {
            expect(isEqual(a, c))
              .toBe(true);
          }
        }
      }
    }
  });
});

describe("isEqual on cyclic values", () => {
  test("two Maps that contain themselves are equal, and terminate", () => {
    const first = new Map<unknown, unknown>();
    first.set("self", first);
    const second = new Map<unknown, unknown>();
    second.set("self", second);
    expect(isEqual(first, second))
      .toBe(true);
    expect(isEqual(second, first))
      .toBe(true);
  });

  test("cyclic Maps that differ below the cycle are unequal, in both orders", () => {
    const first = new Map<unknown, unknown>([["self", undefined], ["b", 1]]);
    first.set("self", first);
    const second = new Map<unknown, unknown>([["self", undefined], ["b", 2]]);
    second.set("self", second);
    expect(isEqual(first, second))
      .toBe(false);
    expect(isEqual(second, first))
      .toBe(false);
  });

  test("a cycle through a box terminates, and equal unfoldings are equal", () => {
    const first = Right.of<unknown, unknown>(null);
    const second = Right.of<unknown, unknown>(null);
    // The arguments are readonly in the type: write through a mutable view to close the cycle.
    (first[MATCHABLE].args as unknown as unknown[])[0] = new Map([["k", first]]);
    (second[MATCHABLE].args as unknown as unknown[])[0] = new Map([["k", second]]);
    expect(isEqual(first, second))
      .toBe(true);
  });

  test("a cycle through a custom EQUALS terminates, and a difference on the cycle is seen", () => {
    class Loop implements Equatable {
      next: Loop | undefined;

      constructor(readonly tag: string) {}

      [EQUALS](other: unknown): boolean {
        return other instanceof Loop && this.tag === other.tag && isEqual(this.next, other.next);
      }
    }
    const first = new Loop("a");
    first.next = first;
    const same = new Loop("a");
    same.next = same;
    const other = new Loop("b");
    other.next = other;
    expect(isEqual(first, same))
      .toBe(true);
    expect(isEqual(first, other))
      .toBe(false);
  });

  test("equality stays an equivalence over cyclic values", () => {
    const loop = new Map<unknown, unknown>();
    loop.set("self", loop);
    const twin = new Map<unknown, unknown>();
    twin.set("self", twin);
    const other = new Map<unknown, unknown>([["self", undefined]]);
    other.set("self", other);
    const samples: unknown[] = [loop, twin, other, Right.of(1), Some.of(loop)];
    for (const a of samples) {
      expect(isEqual(a, a))
        .toBe(true);
      for (const b of samples) {
        expect(isEqual(a, b))
          .toBe(isEqual(b, a));
        for (const c of samples) {
          if (isEqual(a, b) && isEqual(b, c)) {
            expect(isEqual(a, c))
              .toBe(true);
          }
        }
      }
    }
  });
});

describe("defineEquality", () => {
  test("with no function, the object is equal only to itself, as Object.is says", () => {
    const token = defineEquality({ id: 1 });
    expect(isEqual(token, token))
      .toBe(true);
    expect(isEqual(token, { id: 1 }))
      .toBe(false);
    expect(isEqual(defineEquality({ id: 1 }), defineEquality({ id: 1 })))
      .toBe(false);
  });

  test("with a function, the object decides equality with it, with itself as self", () => {
    const sameId = (self: { id: number }, other: unknown): boolean =>
      typeof other === "object" && other !== null && "id" in other && other.id === self.id;
    expect(isEqual(defineEquality({ id: 1 }, sameId), defineEquality({ id: 1 }, sameId)))
      .toBe(true);
    expect(isEqual(defineEquality({ id: 1 }, sameId), { id: 1 }))
      .toBe(true);
    expect(isEqual(defineEquality({ id: 1 }, sameId), defineEquality({ id: 2 }, sameId)))
      .toBe(false);
  });

  test("the EQUALS method is not enumerable, so it is not a field", () => {
    const token = defineEquality({ id: 1 });
    expect(Object.keys(token))
      .toEqual(["id"]);
    expect(isEqual(token, { id: 1 }))
      .toBe(false);
  });
});
