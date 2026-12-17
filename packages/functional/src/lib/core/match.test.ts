import { describe, expect, test } from "vitest";
import { Left, Right, type Either } from "../types/either.ts";
import { None, Some, type Maybe } from "../types/maybe.ts";
import { MATCHABLE, match, use } from "./match.ts";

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

describe("use", () => {
  test("runs the handler of the case, and returns nothing", () => {
    const seen: unknown[] = [];
    expect(use(Right.of(1), { Right: (value) => seen.push(value), Left: () => {} }))
      .toBeUndefined();
    expect(seen)
      .toEqual([1]);
  });

  test("a mix of async and sync handlers is a type error, so no promise is dropped", () => {
    const seen: string[] = [];
    // @ts-expect-error an async handler is not allowed beside a sync one: its promise would drop
    use(Right.of<number, string>(1), {
      Right: async () => {
        seen.push("right");
      },
      Left: () => {},
    });
    // @ts-expect-error a handler returning a promise is not a synchronous effect
    use(Right.of<number, string>(1), { Right: () => Promise.resolve(), Left: () => {} });
    expect(seen)
      .toEqual(["right"]);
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
