import { describe, expect, test } from "vitest";
import { Left, Right } from "../either.ts";
import { match } from "../../core/match.ts";
import { ap, flatMap, map } from "../../algebra/functor.ts";
import { filter } from "./filter.ts";
import { scan } from "./scan.ts";
import { type Cancel, run, Stream, subscribe } from "./stream.ts";
import { succeed } from "./task.ts";
import { switchMap } from "./switch-map.ts";

/** An endless iterable that counts how many of its items were taken. */
function endless(): { items: Iterable<number>; taken: () => number } {
  let taken = 0;
  const items: Iterable<number> = {
    * [Symbol.iterator]() {
      for (let n = 1; ; n += 1) {
        taken += 1;
        yield n;
      }
    },
  };
  return { items, taken: () => taken };
}

describe("cancel from a next handler", () => {
  test("stops a synchronous source at once: an endless iterable ends", () => {
    const { items, taken } = endless();
    const seen: number[] = [];
    run(Stream.fromIterable(items), {
      next: (value, cancel) => {
        seen.push(value);
        if (value === 3) {
          cancel();
        }
      },
    });
    expect(seen)
      .toEqual([1, 2, 3]);
    expect(taken())
      .toBe(3);
  });

  test("the subscribe handler gets cancel too, and sees no item after it", () => {
    const { items, taken } = endless();
    const seen: unknown[] = [];
    subscribe(Stream.fromIterable(items), {
      next: (item, cancel) => {
        seen.push(item);
        if (seen.length === 2) {
          cancel();
        }
      },
    });
    expect(seen)
      .toEqual([Right.of(1), Right.of(2)]);
    expect(taken())
      .toBe(2);
  });

  test("no end is delivered after a cancel", () => {
    const ends: unknown[] = [];
    subscribe(Stream.fromIterable([1, 2, 3]), {
      next: (_item, cancel) => cancel(),
      end: (result) => ends.push(result),
    });
    expect(ends)
      .toEqual([]);
  });

  test("cancelling twice, or again after the run is over, does nothing", () => {
    let cancelled: Cancel | undefined;
    const seen: number[] = [];
    run(Stream.fromIterable([1, 2]), {
      next: (value, cancel) => {
        seen.push(value);
        cancelled = cancel;
        cancel();
        cancel();
      },
      ok: () => seen.push(0),
    });
    cancelled?.();
    expect(seen)
      .toEqual([1]);
  });

  test("the cleanup of a synchronous source runs once, after the source returns", () => {
    const log: string[] = [];
    const stream = Stream.from<number>((sink) => {
      for (let n = 1; ; n += 1) {
        log.push(`item ${n}`);
        sink.next(Right.of(n));
        if (n === 2) {
          break;
        }
      }
      return () => log.push("cleanup");
    });
    run(stream, {
      next: (_value, cancel) => {
        log.push("cancel");
        cancel();
      },
    });
    expect(log)
      .toEqual(["item 1", "cancel", "item 2", "cleanup"]);
  });

  test("a failed item reaches subscribe's next with cancel, which stops the source", () => {
    const { items, taken } = endless();
    const failed: string[] = [];
    const stream = map(Stream.fromIterable(items), (n) => {
      if (n % 2 === 0) {
        throw new Error(`bad ${n}`);
      }
      return n;
    });
    subscribe(stream, {
      next: (item, cancel) => {
        match<number, Error, void>(item, {
          Right: () => {},
          Left: () => {
            failed.push("failed");
            cancel();
          },
        });
      },
    });
    expect(failed)
      .toEqual(["failed"]);
    expect(taken())
      .toBe(2);
  });
});

describe("cancel from an error handler", () => {
  test("stops the run after a failed item, and the source too", () => {
    const { items, taken } = endless();
    const seen: string[] = [];
    const stream = map(Stream.fromIterable(items), (n) => {
      if (n === 2) {
        throw new Error("broken");
      }
      return n;
    });
    run(stream, {
      next: (value) => seen.push(`item ${value}`),
      error: (error, cancel) => {
        seen.push(`error ${error.message}`);
        cancel();
      },
    });
    expect(seen)
      .toEqual(["item 1", "error broken"]);
    expect(taken())
      .toBe(2);
  });

  test("on a failed end, the cancel does nothing", () => {
    const ends: string[] = [];
    run(Stream.fail("gone"), {
      error: (error, cancel) => {
        cancel();
        ends.push(error);
      },
    });
    expect(ends)
      .toEqual(["gone"]);
  });
});

describe("cancel reaches a synchronous source through operators", () => {
  test("map passes the cancel to the source", () => {
    const { items, taken } = endless();
    const seen: number[] = [];
    run(map(Stream.fromIterable(items), (n) => n * 10), {
      next: (value, cancel) => {
        seen.push(value);
        if (value === 20) {
          cancel();
        }
      },
    });
    expect(seen)
      .toEqual([10, 20]);
    expect(taken())
      .toBe(2);
  });

  test("filter stops the source once the handler cancels", () => {
    const { items, taken } = endless();
    const seen: number[] = [];
    run(filter(Stream.fromIterable(items), (n) => n % 2 === 0), {
      next: (value, cancel) => {
        seen.push(value);
        if (value === 4) {
          cancel();
        }
      },
    });
    expect(seen)
      .toEqual([2, 4]);
    expect(taken())
      .toBe(4);
  });

  test("scan stops the source once the handler cancels", () => {
    const { items, taken } = endless();
    const seen: number[] = [];
    run(scan(Stream.fromIterable(items), (sum, n) => sum + n, 0), {
      next: (value, cancel) => {
        seen.push(value);
        if (value >= 6) {
          cancel();
        }
      },
    });
    expect(seen)
      .toEqual([1, 3, 6]);
    expect(taken())
      .toBe(3);
  });

  test("switchMap stops the source once the handler cancels", () => {
    const { items, taken } = endless();
    const seen: number[] = [];
    run(switchMap(Stream.fromIterable(items), (n) => succeed(n)), {
      next: (switched, cancel) => {
        seen.push(switched.value);
        if (switched.value === 2) {
          cancel();
        }
      },
    });
    expect(seen)
      .toEqual([1, 2]);
    expect(taken())
      .toBe(2);
  });

  test("a filter stops its source after a failure, even when the source is synchronous", () => {
    const { items, taken } = endless();
    const failures: unknown[] = [];
    run(filter(Stream.fromIterable(items), (n) => {
      if (n === 3) {
        throw new Error("predicate broke");
      }
      return true;
    }), {
      error: (error) => failures.push(error),
    });
    expect(failures)
      .toHaveLength(1);
    expect(taken())
      .toBe(3);
  });

  test("flatMap over a synchronous source runs the source to its end before delivering", () => {
    const seen: number[] = [];
    run(flatMap(Stream.fromIterable([1, 2]), (n) => Stream.fromIterable([n, n])), {
      next: (value) => seen.push(value),
    });
    expect(seen)
      .toEqual([1, 1, 2, 2]);
  });
});

describe("cancel reaches a synchronous source under flatMap and ap", () => {
  test("an endless outer source stops once the handler cancels", () => {
    const { items, taken } = endless();
    const seen: number[] = [];
    run(flatMap(Stream.fromIterable(items), (n) => Stream.fromIterable([n, n])), {
      next: (value, cancel) => {
        seen.push(value);
        if (seen.length === 3) {
          cancel();
        }
      },
    });
    expect(seen)
      .toEqual([1, 1, 2]);
    expect(taken())
      .toBe(2);
  });

  test("an endless inner source stops once the handler cancels", () => {
    const { items, taken } = endless();
    const seen: number[] = [];
    run(flatMap(Stream.fromIterable([0]), () => Stream.fromIterable(items)), {
      next: (value, cancel) => {
        seen.push(value);
        if (value === 3) {
          cancel();
        }
      },
    });
    expect(seen)
      .toEqual([1, 2, 3]);
    expect(taken())
      .toBe(3);
  });

  test("ap stops an endless value source once the handler cancels", () => {
    const { items, taken } = endless();
    const seen: number[] = [];
    run(ap(Stream.fromIterable([(n: number) => n * 10]), Stream.fromIterable(items)), {
      next: (value, cancel) => {
        seen.push(value);
        if (value === 20) {
          cancel();
        }
      },
    });
    expect(seen)
      .toEqual([10, 20]);
    expect(taken())
      .toBe(2);
  });
});
