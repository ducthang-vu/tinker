import { isDeepStrictEqual } from "node:util";
import fc from "fast-check";
import { describe, expect, test } from "vitest";
import { Left, Right, type Either } from "../monad/either.ts";
import { ap, flatMap, map } from "../functor/functor.ts";
import { match } from "../monad/monad.ts";
import { EDGE_VALUES, type MonadUnderTest, monadLaws } from "../../testing.ts";
import { run, Stream, type StreamObserver, type StreamSink, subscribe } from "./stream.ts";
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

  test("fail ends the stream with a Left, and fromEither ends with the Either it is given", () => {
    const seen: unknown[] = [];
    subscribe(Stream.fail("boom"), { end: (result) => seen.push(result) });
    subscribe(Stream.fromEither(Right.of(3)), { end: (result) => seen.push(result) });
    expect(seen)
      .toEqual([Left.of("boom"), Right.of(3)]);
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

describe("map on the end: timing and cancellation", () => {
  // A map changes only the end: items pass through, in the order the source delivers them.
  test("each observer of a mapped stream sees the source's items, then its mapped end, in order", () => {
    const mapped = map(Stream.fromIterable([1, 2]), () => "done");
    const first: unknown[] = [];
    const second: unknown[] = [];
    subscribe(mapped, { next: (item) => first.push(item), end: (end) => first.push(end) });
    subscribe(mapped, { next: (item) => second.push(item), end: (end) => second.push(end) });
    const expected = [Right.of(1), Right.of(2), Right.of("done")];
    expect(first)
      .toEqual(expected);
    expect(second)
      .toEqual(expected);
  });

  test("a map of a chain keeps the chain's items in order, and maps only its end", () => {
    const chained = map(
      flatMap(Stream.end(1), (n: number) => Stream.fromIterable([n, n + 1])),
      () => "done",
    );
    const seen: unknown[] = [];
    subscribe(chained, { next: (item) => seen.push(item), end: (end) => seen.push(end) });
    expect(seen)
      .toEqual([Right.of(1), Right.of(2), Right.of("done")]);
  });

  test("a subscriber added from inside a handler sees the items after it, and each observer its own end once", () => {
    const emitter = Emitter.create<number>();
    const mapped = map(emitter.stream, () => "done");
    const outer: unknown[] = [];
    const inner: unknown[] = [];
    let subscribed = false;
    subscribe(mapped, {
      next: (item) => {
        outer.push(item);
        if (!subscribed) {
          subscribed = true;
          subscribe(mapped, { next: (late) => inner.push(late), end: (end) => inner.push(end) });
        }
      },
      end: (end) => outer.push(end),
    });
    emitter.emit(1);
    emitter.emit(2);
    emitter.complete(undefined);
    expect(outer)
      .toEqual([Right.of(1), Right.of(2), Right.of("done")]);
    expect(inner)
      .toEqual([Right.of(2), Right.of("done")]);
  });

  test("a hot source cancelled before its k-th item delivers exactly the first k items, and no end", () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer(), { maxLength: 8 }),
        fc.nat({ max: 8 }),
        (values, cutAt) => {
          const emitter = Emitter.create<number>();
          const mapped = map(emitter.stream, () => "done");
          const seen: unknown[] = [];
          const cancel = subscribe(mapped, {
            next: (item) => seen.push(item),
            end: (end) => seen.push(end),
          });
          values.forEach((value, index) => {
            if (index === cutAt) {
              cancel();
            }
            emitter.emit(value);
          });
          emitter.complete(undefined);
          const delivered = values.slice(0, cutAt)
            .map((value) => Right.of<number, never>(value));
          const ended = cutAt < values.length ? [] : [Right.of("done")];
          expect(seen)
            .toEqual([...delivered, ...ended]);
        },
      ),
      { seed: 2027 },
    );
  });

  test("a mapping function that throws ends each subscriber with that failure, under any nesting", () => {
    const boom = new Error("boom");
    fc.assert(
      fc.property(
        fc.integer({ min: -3, max: 3 }),
        fc.nat({ max: 5 }),
        (start, depth) => {
          let source = Stream.end(start) as Stream<never, number, Error>;
          for (let level = 0; level < depth; level++) {
            source = map(source, (n: number) => n + 1);
          }
          const failing = map(source, (n: number) => {
            if (n > 0) {
              throw boom;
            }
            return n;
          });
          const seen: unknown[] = [];
          subscribe(failing, { end: (end) => seen.push(end) });
          const finalValue = start + depth;
          expect(seen)
            .toEqual([finalValue > 0 ? Left.of(boom) : Right.of(finalValue)]);
        },
      ),
      { seed: 2028 },
    );
  });
});

describe("map on the end", () => {
  test("a chain of a hundred thousand maps is one subscription, so it does not overflow the stack", () => {
    let stream = Stream.end(0) as Stream<never, number, Error>;
    for (let level = 0; level < 100_000; level++) {
      stream = map(stream, (n: number) => n + 1);
    }
    const seen: unknown[] = [];
    subscribe(stream, { end: (result) => seen.push(result) });
    expect(seen)
      .toEqual([Right.of(100_000)]);
  });

  test("the function of a map runs once for each subscriber, even with no end handler", () => {
    let calls = 0;
    const counted = map(Stream.end(1) as Stream<never, number, Error>, (n: number) => {
      calls++;
      return n;
    });
    subscribe(counted, {});
    subscribe(counted, { end: () => {} });
    expect(calls)
      .toBe(2);
  });

  test("it transforms what the stream ends with", () => {
    const seen: unknown[] = [];
    subscribe(map(Stream.end(2), (n: number) => n * 10), { end: (result) => seen.push(result) });
    expect(seen)
      .toEqual([Right.of(20)]);
  });

  test("items and a failure pass through unchanged", () => {
    const stream = Stream.from<number, number, string>((sink) => {
      sink.next(Right.of(1));
      sink.end(Left.of("bad"));
    });
    const mapped = map(stream, (n: number) => n + 1);
    expect(log(mapped))
      .toEqual(["item ok", "end fail"]);
  });

  test("a throw in the function ends the stream with a failure", () => {
    const seen: unknown[] = [];
    subscribe(map(Stream.end(1), () => {
      throw new Error("bad map");
    }), { end: (result) => seen.push(result) });
    expect(seen)
      .toEqual([Left.of(new Error("bad map"))]);
  });

  test("the data-last map applies to a stream", () => {
    const seen: unknown[] = [];
    subscribe(map((n: number) => n + 1)(Stream.end(1)), { end: (result) => seen.push(result) });
    expect(seen)
      .toEqual([Right.of(2)]);
  });
});

describe("flatMap on the end", () => {
  test("the next stream's items come after this one's, and it ends with its end", () => {
    const first = Stream.from<number, number, never>((sink) => {
      sink.next(Right.of(1));
      sink.end(Right.of(10));
    });
    const chained = flatMap(first, (n: number) => Stream.from<string, string, never>((sink) => {
      sink.next(Right.of(`from ${n}`));
      sink.end(Right.of("done"));
    }));
    expect(log(chained))
      .toEqual(["item ok", "item ok", "end ok"]);
  });

  test("a failed end short-circuits: the function never runs", () => {
    let ran = false;
    const failing = Stream.fail("no");
    const chained = flatMap(failing, () => {
      ran = true;
      return Stream.end(1);
    });
    expect(log(chained))
      .toEqual(["end fail"]);
    expect(ran)
      .toBe(false);
  });

  test("a throw in the function ends the stream with a failure", () => {
    const chained = flatMap(Stream.end(1), () => {
      throw new Error("bad step");
    });
    const seen: unknown[] = [];
    subscribe(chained, { end: (result) => seen.push(result) });
    expect(seen)
      .toEqual([Left.of(new Error("bad step"))]);
  });

  test("cancelling during the second stream cancels that stream", () => {
    let cancelled = false;
    const second = Stream.from<never, void, never>(() => () => {
      cancelled = true;
    });
    const chained = flatMap(Stream.end(1), () => second);
    subscribe(chained, {})();
    expect(cancelled)
      .toBe(true);
  });

  test("cancelling during the first stream cancels that stream", () => {
    let cancelled = false;
    const first = Stream.from<never, number, never>(() => () => {
      cancelled = true;
    });
    const chained = flatMap(first, () => Stream.end(1));
    subscribe(chained, {})();
    expect(cancelled)
      .toBe(true);
  });

  test("the data-last flatMap chains a stream", () => {
    const seen: unknown[] = [];
    subscribe(flatMap((n: number) => Stream.end(n + 1))(Stream.end(1)), {
      end: (result) => seen.push(result),
    });
    expect(seen)
      .toEqual([Right.of(2)]);
  });
});

describe("flatMap on synchronous streams runs at a constant depth", () => {
  const countDown = (n: number): Stream<never, number, Error> =>
    n === 0
      ? Stream.end(0)
      : flatMap(Stream.end(n), () => countDown(n - 1));

  test("a chain 5000 levels deep ends with its result instead of overflowing the stack", () => {
    const ended: unknown[] = [];
    subscribe(countDown(5000), { end: (result) => ended.push(result) });
    expect(ended)
      .toEqual([Right.of(0)]);
  });

  test("a chain built left-nested, 3000 flatMaps by reduce, runs to its result", () => {
    const outcomes: string[] = [];
    const chain = Array.from({ length: 3000 })
      .reduce<Stream<never, number, Error>>(
        (stream) => flatMap(stream, (value: number) => Stream.end(value + 1)),
        Stream.end(0),
      );
    run(chain, {
      ok: (value) => outcomes.push(`ok ${value}`),
      error: (error) => outcomes.push(`error ${error.message}`),
    });
    expect(outcomes)
      .toEqual(["ok 3000"]);
  });

  test("a chain cancelled after its first source ends, before its next stream starts, never starts that stream", () => {
    const started: string[] = [];
    const second = Stream.from<never, number, never>((sink) => {
      started.push("second");
      sink.end(Right.of(2));
    });
    const chained = flatMap(Stream.end(1), () => second);
    const handle = { cancel: (): void => {} };
    // Queued before the chain's own start, so it runs between the chain's first end and its next
    // stream: the cancel lands in that gap.
    const outer = flatMap(Stream.end(0), () =>
      Stream.from<never, number, never>((sink) => {
        const trigger = flatMap(Stream.end(0), () =>
          Stream.from<never, number, never>((inner) => {
            handle.cancel();
            inner.end(Right.of(0));
          }));
        subscribe(trigger, {});
        handle.cancel = subscribe(chained, {});
        sink.end(Right.of(3));
      }));
    subscribe(outer, {});
    expect(started)
      .toEqual([]);
  });

  test("a chained stream cancelled before its turn never starts", () => {
    const started: string[] = [];
    const second = Stream.from<number, number, never>((sink) => {
      started.push("second");
      sink.end(Right.of(2));
    });
    let cancelChained: () => void = () => {};
    const chained = flatMap(Stream.end(1), () => second);
    const outer = flatMap(Stream.end(0), () =>
      Stream.from<never, number, never>((sink) => {
        // Running inside a queued step, this subscription's start waits in the queue; cancelling
        // before it runs stops it.
        cancelChained = subscribe(chained, {});
        cancelChained();
        sink.end(Right.of(3));
      }));
    subscribe(outer, {});
    expect(started)
      .toEqual([]);
  });
});

describe("monad laws on the end", () => {
  /**
   * What a subscriber is told, as plain data: each item, then the end. A stream in a success is
   * logged too, so nested streams compare by what they deliver, not by identity.
   */
  function logOf(stream: Stream<unknown, unknown, unknown>): unknown[] {
    const events: unknown[] = [];
    subscribe(stream, {
      next: (item) => events.push(["item", item]),
      end: (result) => events.push(["end", showValue(match(result, {
        Right: (value) => value,
        Left: (error) => error,
      }))]),
    });
    return events;
  }

  /** A value with streams inside arrays logged, so nested streams compare by content. */
  function showValue(value: unknown): unknown {
    if (value instanceof Stream) {
      return logOf(value);
    }
    return Array.isArray(value) ? value.map(showValue) : value;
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

  const streamMonad: MonadUnderTest<Stream<unknown, unknown, unknown>, unknown> = {
    name: "Stream",
    samples: [
      ...EDGE_VALUES.map((value) => ending(Right.of(value), [Right.of(1), Left.of("bad")])),
      ...EDGE_VALUES.map((value) => ending(Left.of(value), [Right.of(2)])),
      ending(Right.of(Stream.end("inner")), [Right.of(3)]),
      ending(Right.of(Stream.fail("inner failure"))),
      Stream.fromIterable([1, 2]),
    ],
    values: EDGE_VALUES,
    of: (value) => Stream.end(value),
    map: (stream, f) => map(stream, f),
    flatMap: (stream, f) => flatMap(stream, f),
    equal: (a, b) => isDeepStrictEqual(logOf(a), logOf(b)),
    functions: [
      Stream.end((value: unknown) => [value]),
      Stream.end((value: unknown) => [value, value]),
      // A failed function stream: ap ends with its failure, and the value stream never runs.
      Stream.fail("no function") as Stream<unknown, (value: unknown) => unknown, unknown>,
    ],
    ap: (ff, fa) => ap(ff as Stream<unknown, (value: unknown) => unknown, unknown>, fa),
    cases: ["Right", "Left"],
    successCase: "Right",
    caseOf: endCase,
    f: (value) => [value],
    g: (value) => [value, value],
    step: (value) => (value === null ? Stream.fail("null") : Stream.end([value])),
    nextStep: (value) =>
      (value === undefined ? Stream.fail("undefined") : Stream.end([value, value])),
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
