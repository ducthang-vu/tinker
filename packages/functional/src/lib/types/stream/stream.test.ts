import { isDeepStrictEqual } from "node:util";
import fc from "fast-check";
import { describe, expect, test } from "vitest";
import { Left, Right, type Either } from "../either.ts";
import { ap, flatMap, map } from "../../algebra/functor.ts";
import { match, use } from "../../core/match.ts";
import { EDGE_VALUES, type MonadUnderTest, monadLaws } from "../../testing/laws.ts";
import { later, run, Stream, type StreamObserver, type StreamSink, subscribe } from "./stream.ts";
import { withUnhandledReporter } from "./unhandled.ts";
import { Emitter } from "./emitter.ts";

/** Everything a subscriber is told, in order, as a readable log. */
const log = <T, R, E>(stream: Stream<T, R, E>): string[] => {
  const events: string[] = [];
  subscribe(stream, {
    next: (item) => events.push(`item ${describe1(item)}`),
    end: (result) => events.push(`end ${describe1(result)}`),
  });
  return events;
};

const describe1 = (either: Either<unknown, unknown>): string =>
  Object.is(either.constructor, Right) ? "ok" : "fail";

describe("the grammar: items, then one end", () => {
  test("fromIterable delivers the items in order, then ends with undefined", () => {
    const values: unknown[] = [];
    let ended: unknown;
    subscribe(Stream.fromIterable([1, 2]), {
      next: (item) => values.push((item as Either<unknown, unknown>)),
      end: (result) => {
        ended = result;
      },
    });
    expect(values)
      .toEqual([Right.of(1), Right.of(2)]);
    expect(ended)
      .toEqual(Right.of(undefined));
  });

  test("end delivers its result, and nothing after it", () => {
    const seen: unknown[] = [];
    subscribe(Stream.end("done"), {
      next: (item) => seen.push(["item", item]),
      end: (result) => seen.push(["end", result]),
    });
    expect(seen)
      .toEqual([["end", Right.of("done")]]);
  });

  test("end ends the stream with a Right, and fail ends it with a Left", () => {
    const seen: unknown[] = [];
    subscribe(Stream.end(3), { end: (result) => seen.push(result) });
    subscribe(Stream.fail("boom"), { end: (result) => seen.push(result) });
    expect(seen)
      .toEqual([Right.of(3), Left.of("boom")]);
  });

  test("a second end is ignored, and so is a late item", () => {
    const stream = Stream.from<number, string>((sink) => {
      sink.end(Right.of("first"));
      sink.end(Right.of("second"));
      sink.next(Right.of(1));
    });
    expect(log(stream))
      .toEqual(["end ok"]);
  });

  test("a failed item does not end the stream", () => {
    const stream = Stream.from<number, void, string>((sink) => {
      sink.next(Left.of("bad"));
      sink.next(Right.of(2));
      sink.end(Right.of(undefined));
    });
    expect(log(stream))
      .toEqual(["item fail", "item ok", "end ok"]);
  });

  test("a hot source cannot deliver after its end, or end twice", () => {
    const hot = Stream.hot<number, void, never>((observer) => {
      observer.end?.(Right.of(undefined));
      observer.next?.(Right.of(5));
      observer.end?.(Right.of(undefined));
      return () => {};
    });
    const seen: unknown[] = [];
    subscribe(hot, { next: (item) => seen.push(item), end: (result) => seen.push(result) });
    expect(seen)
      .toEqual([Right.of(undefined)]);
  });

  test("a hot source's items stop after the cancel, and its cancel still runs", () => {
    let removed = false;
    let emit: ((item: Either<number, never>) => void) | undefined;
    const hot = Stream.hot<number, void, never>((observer) => {
      emit = (item) => observer.next?.(item);
      return () => {
        removed = true;
      };
    });
    const seen: unknown[] = [];
    const cancel = subscribe(hot, { next: (item) => seen.push(item) });
    emit?.(Right.of(1));
    cancel();
    emit?.(Right.of(2));
    expect(seen)
      .toEqual([Right.of(1)]);
    expect(removed)
      .toBe(true);
  });

  test("a hot stream subscribes its source, and cancelling removes the observer", () => {
    const observers: StreamObserver<number, void, never>[] = [];
    const hot = Stream.hot<number, void, never>((observer) => {
      observers.push(observer);
      return () => observers.splice(observers.indexOf(observer), 1);
    });
    const cancel = subscribe(hot, {});
    expect(observers)
      .toHaveLength(1);
    cancel();
    expect(observers)
      .toHaveLength(0);
  });
});

describe("cancelling and failing inside a computation", () => {
  test("cancelling is silent: no item or end arrives after it", () => {
    let emit: ((item: Either<number, never>) => void) | undefined;
    const stream = Stream.from<number, void, never>((sink) => {
      emit = (item) => sink.next(item);
    });
    const seen: unknown[] = [];
    const cancel = subscribe(stream, { next: (item) => seen.push(item) });
    emit?.(Right.of(1));
    cancel();
    emit?.(Right.of(2));
    expect(seen)
      .toEqual([Right.of(1)]);
  });

  test("cancelling runs the computation's cancel function, once", () => {
    let cancelled = 0;
    const stream = Stream.from<number, void, never>(() => () => {
      cancelled += 1;
    });
    const cancel = subscribe(stream, {});
    cancel();
    cancel();
    expect(cancelled)
      .toBe(1);
  });

  test("the cleanup runs once, at the end; cancelling after the end does not run it again", () => {
    let cancelled = 0;
    const stream = Stream.from<number, void, never>((sink) => {
      sink.end(Right.of(undefined));
      return () => {
        cancelled += 1;
      };
    });
    subscribe(stream, {})();
    expect(cancelled)
      .toBe(1);
  });

  test("a computation that throws ends the stream with an Error", () => {
    const stream = Stream.from<number, void, string>(() => {
      throw new Error("broke");
    });
    expect(log(stream))
      .toEqual(["end fail"]);
    const seen: unknown[] = [];
    subscribe(stream, { end: (result) => seen.push(result) });
    expect(seen)
      .toEqual([Left.of(new Error("broke"))]);
  });

  test("a computation that throws a non-Error ends with that value wrapped as an Error", () => {
    const stream = Stream.from<number, void, string>(() => {
      throw "plain";
    });
    const seen: unknown[] = [];
    subscribe(stream, { end: (result) => seen.push(result) });
    expect(seen[0])
      .toEqual(Left.of(new Error("plain")));
  });

  test("an observer that throws is reported as unhandled, and its run stops", () => {
    const reported: unknown[] = [];
    let calls = 0;
    withUnhandledReporter((error) => reported.push(error), () => {
      subscribe(Stream.fromIterable([1, 2, 3]), {
        next: () => {
          calls++;
          throw new Error("observer bug");
        },
      });
    });
    expect(calls)
      .toBe(1);
    expect(reported.map((error) => (error as Error).message))
      .toEqual(["observer bug"]);
  });

  test("an observer that throws cancels its run, so the source's cleanup runs once", () => {
    let sink!: StreamSink<number, void, never>;
    let cleaned = 0;
    const stream = Stream.from<number, void, never>((created) => {
      sink = created;
      return () => {
        cleaned++;
      };
    });
    const reported: unknown[] = [];
    withUnhandledReporter((error) => reported.push(error), () => {
      subscribe(stream, {
        next: () => {
          throw new Error("observer bug");
        },
      });
      sink.next(Right.of(1));
      sink.next(Right.of(2));
    });
    expect(cleaned)
      .toBe(1);
    expect(reported)
      .toHaveLength(1);
  });

  test("an observer that throws during the source's end is reported too", () => {
    const reported: unknown[] = [];
    withUnhandledReporter((error) => reported.push(error), () => {
      subscribe(Stream.end(1), {
        end: () => {
          throw new Error("end bug");
        },
      });
    });
    expect(reported.map((error) => (error as Error).message))
      .toEqual(["end bug"]);
  });

  test("a finished stream's computation that throws is reported as unhandled, and subscribe does not throw", () => {
    const reported: unknown[] = [];
    const stream = Stream.from<number, void, never>((sink) => {
      sink.end(Right.of(undefined));
      throw new Error("after the end");
    });
    withUnhandledReporter((error) => reported.push(error), () => {
      expect(() => subscribe(stream, {}))
        .not.toThrow();
    });
    expect(reported.map((error) => (error as Error).message))
      .toEqual(["after the end"]);
  });

  test("a computation that throws after it has ended the stream is reported, not turned into a second end", () => {
    const ends: unknown[] = [];
    const reported: unknown[] = [];
    const stream = Stream.from<number, void, never>((sink) => {
      sink.end(Right.of(undefined));
      throw new Error("after the end");
    });
    withUnhandledReporter((error) => reported.push(error), () => {
      subscribe(stream, { end: (result) => ends.push(result) });
    });
    expect(ends.length)
      .toBe(1);
    expect(reported.length)
      .toBe(1);
  });

  test("a hot stream whose source cannot start fails the run with an Error", () => {
    const ends: unknown[] = [];
    const stream = Stream.hot<number, void, never>(() => {
      throw new Error("cannot start");
    });
    subscribe(stream, { end: (result) => ends.push(result) });
    expect(ends.length)
      .toBe(1);
    expect(match(ends[0] as Either<void, Error>, {
      Left: (error) => error.message,
      Right: () => "succeeded",
    }))
      .toBe("cannot start");
  });

  test("a hot source that ends and then throws in its subscribe is reported, and the run keeps its one end", () => {
    const ends: unknown[] = [];
    const reported: unknown[] = [];
    const stream = Stream.hot<number, void, never>((observer) => {
      observer.end?.(Right.of(undefined));
      throw new Error("after the end");
    });
    withUnhandledReporter((error) => reported.push(error), () => {
      subscribe(stream, { end: (result) => ends.push(result) });
    });
    expect(ends.length)
      .toBe(1);
    expect(reported.map((error) => (error as Error).message))
      .toEqual(["after the end"]);
  });

  test("fromIterable: an iterable that throws fails the run with an Error", () => {
    function* broken(): Generator<number> {
      yield 1;
      throw new Error("iterator broke");
    }
    const ends: unknown[] = [];
    subscribe(Stream.fromIterable(broken()), { end: (result) => ends.push(result) });
    expect(match(ends[0] as Either<void, Error>, {
      Left: (error) => error.message,
      Right: () => "succeeded",
    }))
      .toBe("iterator broke");
  });
});

describe("run", () => {
  test("unwraps items to next, a successful end to ok", () => {
    const values: number[] = [];
    const ends: unknown[] = [];
    run(Stream.fromIterable([1, 2]), {
      next: (value) => values.push(value),
      ok: (result) => ends.push(result),
    });
    expect(values)
      .toEqual([1, 2]);
    expect(ends)
      .toEqual([undefined]);
  });

  test("a failure goes to error when given", () => {
    const failures: string[] = [];
    run(Stream.fail("boom"), { error: (error) => failures.push(error) });
    expect(failures)
      .toEqual(["boom"]);
  });

  test("a failure with no error handler is reported as unhandled", () => {
    const reported: unknown[] = [];
    withUnhandledReporter((error) => reported.push(error), () => run(Stream.fail("boom")));
    expect(reported)
      .toEqual(["boom"]);
  });

  test("items with no next handler are ignored", () => {
    expect(() => run(Stream.fromIterable([1]), {}))
      .not.toThrow();
  });
});

describe("map on items: timing and cancellation", () => {
  test("each observer of a mapped stream sees the source's items mapped, then its end, in order", () => {
    const source = Stream.from<number, string, Error>((sink) => {
      sink.next(Right.of(1));
      sink.next(Right.of(2));
      sink.end(Right.of("end"));
    });
    const mapped = map(source, (n: number) => n * 10);
    const first: string[] = [];
    const second: string[] = [];
    subscribe(mapped, { next: (item) => first.push(`item ${describe1(item)}`), end: (r) => first.push(`end ${describe1(r)}`) });
    subscribe(mapped, { next: (item) => second.push(`item ${describe1(item)}`), end: (r) => second.push(`end ${describe1(r)}`) });
    expect(first)
      .toEqual(["item ok", "item ok", "end ok"]);
    expect(second)
      .toEqual(first);
  });

  test("a map of a chain maps its items in order, and keeps the chain's end", () => {
    const chained = flatMap(Stream.fromIterable([1, 2]), (n: number) =>
      Stream.fromIterable([n, n]));
    const seen: unknown[] = [];
    run(map(chained, (n: number) => n + 1), { next: (n) => seen.push(n), ok: (end) => seen.push(["end", end]) });
    expect(seen)
      .toEqual([2, 2, 3, 3, ["end", undefined]]);
  });

  test("a hot source cancelled before its k-th item delivers exactly the first k mapped items, and no end", () => {
    let emit: ((n: number) => void) | undefined;
    const hot = Stream.hot<number, void, Error>((observer) => {
      emit = (n) => observer.next?.(Right.of(n));
      return () => {};
    });
    const seen: number[] = [];
    let cancel: () => void = () => {};
    cancel = subscribe(map(hot, (n: number) => n * 2), {
      next: (item) => {
        use(item, {
          Right: (value) => {
            seen.push(value);
            if (value === 4) {
              cancel();
            }
          },
          Left: () => {},
        });
      },
      end: () => seen.push(-1),
    });
    emit?.(1);
    emit?.(2);
    emit?.(3);
    expect(seen)
      .toEqual([2, 4]);
  });

  test("a mapping function that throws makes that item a failure, and the stream goes on", () => {
    const source = Stream.fromIterable([1, 0, 2]);
    const seen: string[] = [];
    run(map(source, (n: number) => {
      if (n === 0) {
        throw new Error("zero");
      }
      return 10 / n;
    }), {
      next: (value) => seen.push(`ok ${value}`),
      error: (error) => seen.push(`error ${error.message}`),
      ok: () => seen.push("end"),
    });
    expect(seen)
      .toEqual(["ok 10", "error zero", "ok 5", "end"]);
  });
});

describe("map on items", () => {
  test("a chain of a hundred thousand maps is one subscription, so it does not overflow the stack", () => {
    const chain = Array.from({ length: 100_000 })
      .reduce<Stream<number, void, Error>>(
        (stream) => map(stream, (n: number) => n + 1),
        Stream.fromIterable([0]),
      );
    const seen: number[] = [];
    run(chain, { next: (value) => seen.push(value) });
    expect(seen)
      .toEqual([100_000]);
  });

  test("the function of a map runs once for each subscriber, even with no end handler", () => {
    let calls = 0;
    const mapped = map(Stream.fromIterable([1]), (n: number) => {
      calls++;
      return n;
    });
    subscribe(mapped, {});
    subscribe(mapped, { next: () => {} });
    expect(calls)
      .toBe(2);
  });

  test("the end and failed items pass through unchanged", () => {
    const source = Stream.from<number, string, string>((sink) => {
      sink.next(Left.of("bad"));
      sink.end(Left.of("gone"));
    });
    expect(log(map(source, (n: number) => n)))
      .toEqual(["item fail", "end fail"]);
  });

  test("the data-last map applies to a stream", () => {
    const double = map((n: number) => n * 2);
    const seen: number[] = [];
    run(double(Stream.fromIterable([1, 2])), { next: (n) => seen.push(n) });
    expect(seen)
      .toEqual([2, 4]);
  });
});

describe("flatMap on items", () => {
  test("the items of each stream come in order, each stream run to its end first", () => {
    const seen: string[] = [];
    run(
      flatMap(Stream.fromIterable(["a", "b"]), (letter: string) =>
        Stream.fromIterable([`${letter}1`, `${letter}2`])),
      { next: (value) => seen.push(value) },
    );
    expect(seen)
      .toEqual(["a1", "a2", "b1", "b2"]);
  });

  test("an inner stream that fails delivers its failure as a failed item, and the stream goes on", () => {
    const inner = (n: number) => Stream.from<number, void, string>((sink) => {
      sink.next(Right.of(n));
      sink.end(Left.of("inner failed"));
    });
    expect(log(flatMap(Stream.fromIterable([1, 2]), inner)))
      .toEqual([
        "item ok",
        "item fail",
        "item ok",
        "item fail",
        "end ok",
      ]);
  });

  test("the end is the outer stream's: the inner streams' ends are not kept", () => {
    const seen: string[] = [];
    subscribe(flatMap(Stream.fromIterable([1]), (n: number) => Stream.end(n)), {
      end: (result) => seen.push(describe1(result)),
    });
    expect(seen)
      .toEqual(["ok"]);
  });

  test("a throw in the function makes that item a failure, and the stream goes on", () => {
    const seen: string[] = [];
    run(flatMap(Stream.fromIterable([1, 2]), (n: number) => {
      if (n === 1) {
        throw new Error("one");
      }
      return Stream.fromIterable([n]);
    }), {
      next: (value) => seen.push(`ok ${value}`),
      error: (error) => seen.push(`error ${error.message}`),
    });
    expect(seen)
      .toEqual(["error one", "ok 2"]);
  });

  test("cancelling during an inner stream cancels that stream", () => {
    let cancelled = 0;
    const inner = Stream.hot<number, void, Error>(() => () => {
      cancelled++;
    });
    const cancel = subscribe(flatMap(Stream.fromIterable([1]), () => inner), {});
    cancel();
    expect(cancelled)
      .toBe(1);
  });

  test("the data-last flatMap chains a stream", () => {
    const pairs = flatMap((n: number) => Stream.fromIterable([n, -n]));
    const seen: number[] = [];
    run(pairs(Stream.fromIterable([1, 2])), { next: (n) => seen.push(n) });
    expect(seen)
      .toEqual([1, -1, 2, -2]);
  });
});

describe("flatMap on synchronous streams runs at a constant depth", () => {
  const countDown = (n: number): Stream<number, void, Error> =>
    n === 0
      ? Stream.fromIterable([0])
      : flatMap(Stream.fromIterable([n]), () => countDown(n - 1));

  test("a chain 5000 levels deep delivers its result instead of overflowing the stack", () => {
    const seen: number[] = [];
    subscribe(countDown(5000), {
      next: (item) => use(item, { Right: (v) => seen.push(v), Left: () => {} }),
    });
    expect(seen)
      .toEqual([0]);
  });

  test("a chain built left-nested, 3000 flatMaps by reduce, runs to its result", () => {
    const outcomes: string[] = [];
    const chain = Array.from({ length: 3000 })
      .reduce<Stream<number, void, Error>>(
        (stream) => flatMap(stream, (value: number) => Stream.fromIterable([value + 1])),
        Stream.fromIterable([0]),
      );
    run(chain, {
      next: (value) => outcomes.push(`ok ${value}`),
      error: (error) => outcomes.push(`error ${error.message}`),
    });
    expect(outcomes)
      .toEqual(["ok 3000"]);
  });
});

describe("monad laws on items", () => {
  /**
   * What a subscriber is told, as plain data, for the laws: each item, and then a failed end as one
   * more failed item. A stream that ends with a success adds nothing, as its end is not delivered
   * as an item.
   */
  function observed(stream: Stream<unknown, unknown, unknown>): unknown[] {
    const events: unknown[] = [];
    subscribe(stream, {
      next: (item) => {
        use(item, {
          Right: (value) => {
            events.push(["ok", value]);
          },
          Left: (error) => {
            events.push(["fail", error]);
          },
        });
      },
      end: (result) => {
        use(result, { Right: () => {}, Left: (error) => events.push(["fail", error]) });
      },
    });
    return events;
  }

  /** The case the end is in: "Right" or "Left", or "none" when the stream never ends. */
  function endCase(stream: Stream<unknown, unknown, unknown>): string {
    let kind = "none";
    subscribe(stream, {
      end: (result) => {
        kind = match(result, { Right: () => "Right", Left: () => "Left" });
      },
    });
    return kind;
  }

  /** A stream with `items` delivered, then the end `end`. */
  function ending(
    end: Either<unknown, unknown>,
    items: readonly Either<unknown, unknown>[] = [],
  ): Stream<unknown, unknown, unknown> {
    return Stream.from<unknown, unknown, unknown>((sink) => {
      for (const item of items) {
        sink.next(item);
      }
      sink.end(end);
    });
  }

  /** A stream of one item, `value`, that ends successfully: the item monad's `of`. */
  const one = (value: unknown): Stream<unknown, unknown, unknown> =>
    ending(Right.of(undefined), [Right.of(value)]);

  const streamMonad: MonadUnderTest<Stream<unknown, unknown, unknown>, unknown> = {
    name: "Stream",
    samples: [
      ...EDGE_VALUES.map((value) => ending(Right.of(undefined), [Right.of(value), Left.of("bad")])),
      ...EDGE_VALUES.map((value) => ending(Left.of(value), [Right.of(2)])),
      ending(Right.of(undefined), [Right.of(3)]),
      ending(Right.of(undefined), [Left.of("failed item")]),
      Stream.fromIterable([1, 2]),
    ],
    values: EDGE_VALUES,
    of: (value) => one(value),
    map: (stream, f) => map(stream, f),
    flatMap: (stream, f) => flatMap(stream, f),
    equal: (a, b) => isDeepStrictEqual(observed(a), observed(b)),
    functions: [
      one((value: unknown) => [value]),
      one((value: unknown) => [value, value]),
      // A failed function item: ap delivers its failure, and the value stream never runs.
      ending(Right.of(undefined), [Left.of("no function")]) as Stream<(value: unknown) => unknown, unknown, unknown>,
    ],
    ap: (ff, fa) => ap(ff as Stream<(value: unknown) => unknown, unknown, unknown>, fa),
    cases: ["Right", "Left"],
    successCase: "Right",
    caseOf: endCase,
    f: (value) => [value],
    g: (value) => [value, value],
    step: (value) => (value === null ? ending(Right.of(undefined), [Left.of("null")]) : one([value])),
    nextStep: (value) =>
      (value === undefined ? ending(Right.of(undefined), [Left.of("undefined")]) : one([value, value])),
  };

  for (const [description, check] of monadLaws(streamMonad)) {
    test(description, check);
  }

  // Synchronous, finite streams only: each one runs to its end during the check.
  test("every law holds on generated synchronous streams, values and functions", () => {
    const values = fc.anything({ maxDepth: 2 });
    const outcomes = fc.oneof(values.map((value) => Right.of<unknown, unknown>(value)),
      values.map((error) => Left.of<unknown, unknown>(error)));
    const streams = fc.tuple(fc.array(outcomes, { maxLength: 3 }), outcomes)
      .map(([items, end]) => ending(end, items));
    fc.assert(
      fc.property(
        fc.array(streams, { maxLength: 4 }),
        fc.array(values, { maxLength: 4 }),
        fc.func(values),
        fc.func(values),
        fc.func(streams),
        fc.func(streams),
        (generatedSamples, generated, f, g, step, nextStep) => {
          monadLaws({
            ...streamMonad,
            samples: [...streamMonad.samples, ...generatedSamples],
            values: [...EDGE_VALUES, ...generated],
            f,
            g,
            step,
            nextStep,
          })
            .forEach(([, check]) => check());
        },
      ),
      { seed: 2026 },
    );
    // Every law, for each run (200 in full, see vitest.setup.ts): slower than the default 5 s.
  }, 30_000);
});

describe("fromIterable and re-running", () => {
  test("an array is replayed by each run", () => {
    const stream = Stream.fromIterable([1, 2]);
    const first: unknown[] = [];
    const second: unknown[] = [];
    run(stream, { next: (n) => first.push(n) });
    run(stream, { next: (n) => second.push(n) });
    expect(first)
      .toEqual([1, 2]);
    expect(second)
      .toEqual([1, 2]);
  });

  test("a generator is used up by the first run", () => {
    function* numbers() {
      yield 1;
      yield 2;
    }
    const stream = Stream.fromIterable(numbers());
    const first: unknown[] = [];
    const second: unknown[] = [];
    run(stream, { next: (n) => first.push(n) });
    run(stream, { next: (n) => second.push(n) });
    expect(first)
      .toEqual([1, 2]);
    expect(second)
      .toEqual([]);
  });
});

describe("cancelling a flatMap before its outer subscribes", () => {
  test("a flatMap cancelled while its start is queued subscribes to nothing", () => {
    const seen: unknown[] = [];
    const chained = flatMap(Stream.fromIterable([1]), (value) => Stream.fromIterable([value]));
    // Nested this deep, `later` queues the work of a flatMap's start, so the cancel comes first.
    const nest = (depth: number): void => {
      if (depth === 0) {
        later(() => {
          const cancel = subscribe(chained, { next: (item) => seen.push(item) });
          cancel();
        });
        return;
      }
      later(() => nest(depth - 1));
    };
    nest(40);
    expect(seen)
      .toEqual([]);
  });

  test("a flatMap over a synchronous source delivers its items before subscribe returns", () => {
    const seen: unknown[] = [];
    const chained = flatMap(Stream.fromIterable([1]), (value) => Stream.fromIterable([value]));
    later(() => {
      const cancel = subscribe(chained, { next: (item) => seen.push(item) });
      cancel();
    });
    expect(seen)
      .toEqual([Right.of(1)]);
  });
});
