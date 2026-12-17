import { describe, expect, test } from "vitest";
import { None, Some } from "@tinker/functional";
import { match, Left, Right, type Either } from "@tinker/functional";
import { resource } from "../../../resource/index.ts";
import { parsePattern } from "../template/pattern.ts";
import { matchPattern } from "./match-binding.ts";

/** Whether `text` as a pattern matches `value`. */
function matches(text: string, value: unknown): boolean {
  return matchPattern(match(parsePattern(text), { Left: (error) => {
    throw error;
  }, Right: (value) => value }), value) !== undefined;
}

describe("match", () => {
  test("present matches anything but null and undefined", () => {
    expect(matches("present", 0))
      .toBe(true);
    expect(matches("present", null))
      .toBe(false);
    expect(matches("present", undefined))
      .toBe(false);
  });

  test("alternatives match when one option does", () => {
    expect(matches(`"loading" | "saving"`, "saving"))
      .toBe(true);
    expect(matches(`"loading" | "saving"`, "idle"))
      .toBe(false);
    expect(matches(`number | null`, null))
      .toBe(true);
  });

  test("a range matches the numbers from its smaller to its larger end, inclusive", () => {
    expect(matches("0..12", 0))
      .toBe(true);
    expect(matches("0..12", 12))
      .toBe(true);
    expect(matches("0..12", 13))
      .toBe(false);
    expect(matches("0..12", "5"))
      .toBe(false);
  });

  test("an open range has one end: 18.. is 18 and above, ..100 is 100 and below", () => {
    expect(matches("18..", 18))
      .toBe(true);
    expect(matches("18..", 17))
      .toBe(false);
    expect(matches("18..", 1e9))
      .toBe(true);
    expect(matches("..100", 100))
      .toBe(true);
    expect(matches("..100", -5))
      .toBe(true);
    expect(matches("..100", 101))
      .toBe(false);
    expect(matches("..100", "5"))
      .toBe(false);
  });

  test("alternatives that bind the same names bind them from the option that matched", () => {
    const ok = matchPattern(match(parsePattern(`{ status: "ok", value } | { status: "cached", value }`), { Left: (error) => {
      throw error;
    }, Right: (value) => value }), { status: "cached", value: 3 });
    expect(ok)
      .toEqual(new Map<string, unknown>([["value", 3]]));
    expect(matches(`{ status: "ok", value } | { status: "cached", value }`, { status: "saving", value: 1 }))
      .toBe(false);
  });

  test("an alias over alternatives binds the whole value, and the shared names", () => {
    const bound = matchPattern(match(parsePattern(`{ id } | { key: id } as item`), { Left: (error) => {
      throw error;
    }, Right: (value) => value }), { key: 9 });
    expect(bound)
      .toEqual(new Map<string, unknown>([["id", 9], ["item", { key: 9 }]]));
  });

  test("not matches what its pattern does not", () => {
    expect(matches(`not "guest"`, "ana"))
      .toBe(true);
    expect(matches(`not "guest"`, "guest"))
      .toBe(false);
  });

  test("absent alone never matches, since a value is not absent by itself", () => {
    expect(matchPattern({ kind: "absent" }, undefined))
      .toBeUndefined();
  });

  test("an absent key matches an object without the key, and only that", () => {
    expect(matches("{ error: absent }", {}))
      .toBe(true);
    expect(matches("{ error: absent }", { error: undefined }))
      .toBe(false);
    expect(matches("{ error: absent }", "not an object"))
      .toBe(false);
  });

  test("an array pattern with a rest needs at least its items", () => {
    expect(matches("[first, ...rest]", [1, 2]))
      .toBe(true);
    expect(matches("[first, ...rest]", []))
      .toBe(false);
    expect(matches("[first, ...rest]", "x"))
      .toBe(false);
  });
});

describe("match: Maybe and Either", () => {
  test("some matches a Maybe with a value, and binds its payload", () => {
    const bound = matchPattern(match(parsePattern("some(name)"), { Left: (error) => {
      throw error;
    }, Right: (value) => value }), Some.of("Ada"));
    expect(bound)
      .toEqual(new Map([["name", "Ada"]]));
    expect(matches("some(_)", None.of()))
      .toBe(false);
  });

  test("none matches an empty Maybe, and not a value", () => {
    expect(matches("none", None.of()))
      .toBe(true);
    expect(matches("none", Some.of(1)))
      .toBe(false);
    expect(matches("none", null))
      .toBe(false);
  });

  test("the payload of some must match its pattern", () => {
    expect(matches("some(1)", Some.of(1)))
      .toBe(true);
    expect(matches("some(1)", Some.of(2)))
      .toBe(false);
  });

  test("ok matches a Right and binds its value; error matches a Left and binds its error", () => {
    expect(matchPattern(match(parsePattern("ok(n)"), { Left: (error) => {
      throw error;
    }, Right: (value) => value }), Right.of(3)))
      .toEqual(new Map([["n", 3]]));
    expect(matchPattern(match(parsePattern("error(e)"), { Left: (error) => {
      throw error;
    }, Right: (value) => value }), Left.of("down")))
      .toEqual(new Map([["e", "down"]]));
    expect(matches("ok(_)", Left.of("down")))
      .toBe(false);
    expect(matches("error(_)", Right.of(3)))
      .toBe(false);
    expect(matches("error(_)", 3))
      .toBe(false);
    expect(matches("ok(_)", 3))
      .toBe(false);
  });

  test("a wrapper matches only its own kind, not a plain value", () => {
    expect(matches("some(_)", "text"))
      .toBe(false);
    expect(matches("ok(_)", Some.of(1)))
      .toBe(false);
  });

  test("alternatives must bind the same names, or none", () => {
    expect(() => match(parsePattern("some(a) | none"), { Left: (error) => {
      throw error;
    }, Right: (value) => value }))
      .toThrow("Alternatives must bind the same names, or none");
    expect(() => match(parsePattern("{ a } | { b }"), { Left: (error) => {
      throw error;
    }, Right: (value) => value }))
      .toThrow("Alternatives must bind the same names, or none");
    expect(() => match(parsePattern("not ok(a)"), { Left: (error) => {
      throw error;
    }, Right: (value) => value }))
      .toThrow("\"not\" cannot bind names");
  });
});

describe("match: as-patterns", () => {
  test("an alias binds the whole value, and the pattern's names too", () => {
    const user = { id: 7, name: "Ada" };
    expect(matchPattern(match(parsePattern("{ id, name } as user"), { Left: (error) => {
      throw error;
    }, Right: (value) => value }), user))
      .toEqual(new Map<string, unknown>([["id", 7], ["name", "Ada"], ["user", user]]));
  });

  test("an alias matches only when its pattern does", () => {
    expect(matches("{ id } as user", { name: "Ada" }))
      .toBe(false);
    expect(matches("[first, ...rest] as list", []))
      .toBe(false);
    expect(matches("[first, ...rest] as list", [1, 2]))
      .toBe(true);
  });

  test("an alias binds the value of an alias that matches nothing else", () => {
    expect(matchPattern(match(parsePattern("_ as any"), { Left: (error) => {
      throw error;
    }, Right: (value) => value }), 5))
      .toEqual(new Map([["any", 5]]));
    expect(matchPattern(match(parsePattern("some(x) as m"), { Left: (error) => {
      throw error;
    }, Right: (value) => value }), Some.of(3)))
      .toEqual(new Map<string, unknown>([["x", 3], ["m", Some.of(3)]]));
  });
});

describe("match: tuples", () => {
  test("a tuple matches an array of exactly its length", () => {
    expect(matches("(a, b)", [1, 2]))
      .toBe(true);
    expect(matches("(a, b)", [1]))
      .toBe(false);
    expect(matches("(a, b)", [1, 2, 3]))
      .toBe(false);
    expect(matches("(a, { id })", [1, { id: 4 }]))
      .toBe(true);
  });
});

describe("match: regex patterns", () => {
  test("a regex matches a string, and not another value", () => {
    expect(matches(String.raw`/^\d+$/`, "42"))
      .toBe(true);
    expect(matches(String.raw`/^\d+$/`, "x1"))
      .toBe(false);
    expect(matches(String.raw`/^\d+$/`, 42))
      .toBe(false);
  });

  test("named groups bind the group's text, or undefined when it did not take part", () => {
    const pattern = match(parsePattern(String.raw`/(?<id>\d+)-(?<tag>\w+)?/`), { Left: (error) => {
      throw error;
    }, Right: (value) => value });
    expect(matchPattern(pattern, "12-"))
      .toEqual(new Map<string, unknown>([["id", "12"], ["tag", undefined]]));
    expect(matchPattern(pattern, "12-ok"))
      .toEqual(new Map<string, unknown>([["id", "12"], ["tag", "ok"]]));
  });

  test("a regex without groups binds nothing, and an alias binds the string", () => {
    expect(matchPattern(match(parsePattern("/a/"), { Left: (error) => {
      throw error;
    }, Right: (value) => value }), "a"))
      .toEqual(new Map());
    expect(matchPattern(match(parsePattern("/(?<x>a)/ as s"), { Left: (error) => {
      throw error;
    }, Right: (value) => value }), "a"))
      .toEqual(new Map<string, unknown>([["x", "a"], ["s", "a"]]));
  });
});

describe("match: resources", () => {
  /** A resource whose loader the test settles by hand. */
  function pending(options: { lazy?: boolean } = {}) {
    const settle: { resolve: (value: number) => void; reject: (error: Error) => void } = {
      resolve: () => undefined,
      reject: () => undefined,
    };
    const loaded = resource<number>(() => new Promise<number>((resolve, reject) => {
      settle.resolve = resolve;
      settle.reject = reject;
    }), { default: 0, ...options });
    return { loaded, settle };
  }

  test("loading matches while a load runs, and nothing else does", () => {
    const { loaded } = pending();
    expect(["loading", "failed", "empty", "ready"].filter((text) => matches(text, loaded)))
      .toEqual(["loading"]);
  });

  test("empty matches a resource that nothing has supplied a value to", () => {
    const { loaded } = pending({ lazy: true });
    expect(["loading", "failed", "empty", "ready"].filter((text) => matches(text, loaded)))
      .toEqual(["empty"]);
  });

  test("ready matches once a value is supplied, and binds it", async () => {
    const { loaded, settle } = pending();
    settle.resolve(7);
    await Promise.resolve();
    expect(matchPattern(match(parsePattern("ready(n)"), { Left: (error) => {
      throw error;
    }, Right: (value) => value }), loaded))
      .toEqual(new Map([["n", 7]]));
    expect(matches("ready(8)", loaded))
      .toBe(false);
    loaded.set(8);
    expect(matches("ready(8)", loaded))
      .toBe(true);
  });

  test("failed matches when not loading and an error is set, and binds the error", async () => {
    const { loaded, settle } = pending();
    const down = new Error("down");
    settle.reject(down);
    await Promise.resolve();
    expect(matchPattern(match(parsePattern("failed(e)"), { Left: (error) => {
      throw error;
    }, Right: (value) => value }), loaded))
      .toEqual(new Map([["e", down]]));
    expect(matches("ready", loaded))
      .toBe(false);
    loaded.reload();
    expect(["loading", "failed"].filter((text) => matches(text, loaded)))
      .toEqual(["loading"]);
  });

  test("a ready pattern kept to a state matches only a resource that got its value so", async () => {
    const { loaded, settle } = pending();
    const fetched = { kind: "ready", pattern: { kind: "any" }, state: "fetched" } as const;
    const written = { kind: "ready", pattern: { kind: "any" }, state: "written" } as const;
    settle.resolve(1);
    await Promise.resolve();
    expect([fetched, written].map((pattern) => matchPattern(pattern, loaded) !== undefined))
      .toEqual([true, false]);
    loaded.set(2);
    expect([fetched, written].map((pattern) => matchPattern(pattern, loaded) !== undefined))
      .toEqual([false, true]);
  });

  test("resource patterns match only resources", () => {
    const fake = { state: () => "idle", value: () => 1, error: () => undefined };
    for (const value of [1, null, Some.of(1), Right.of(1), fake]) {
      expect(["loading", "failed", "empty", "ready"].filter((text) => matches(text, value)))
        .toEqual([]);
    }
  });
});
