import { describe, expect, test } from "vitest";
import { Left, Right } from "../monad/either.ts";
import { match } from "../monad/monad.ts";
import { Emitter } from "./emitter.ts";
import { run, Stream, subscribe } from "./stream.ts";
import { fail, fromComputation, succeed, type Task } from "./task.ts";
import { Superseded, type Switched, switchMap } from "./switch-map.ts";

/** A task that waits: its ok and error are kept to settle it later, and its cancels are counted. */
function waiting<T, E>() {
  const settle: { ok?: (value: T) => void; error?: (error: E) => void } = {};
  let cancels = 0;
  const task: Task<T, E | Error> = fromComputation<T, E>((ok, error) => {
    settle.ok = ok;
    settle.error = error;
    return () => {
      cancels += 1;
    };
  });
  return { task, settle, cancelled: () => cancels };
}

/** The items and the end of a switched stream, as they arrive. */
function collect<T, U, F>(stream: Stream<Switched<T, U, F>, void, unknown>) {
  const items: Switched<T, U, F>[] = [];
  const ended: { ok?: void; error?: unknown }[] = [];
  const cancel = subscribe(stream, {
    next: (item) => {
      match<Switched<T, U, F>, unknown, void>(item, {
        Right: (value) => {
          items.push(value);
        },
        Left: () => {},
      });
    },
    end: (result) => {
      match<void, unknown, void>(result, {
        Right: () => {
          ended.push({ ok: undefined });
        },
        Left: (error) => {
          ended.push({ error });
        },
      });
    },
  });
  return { items, ended, cancel };
}

const outcomeOf = <U, F>(item: Switched<unknown, U, F>) => item.outcome;

describe("switchMap", () => {
  test("each value runs its task, and the items arrive in order, then the end", () => {
    const source = Stream.fromIterable([1, 2, 3]);
    const { items, ended } = collect(switchMap(source, (n) => succeed(n * 10)));
    expect(items.map((item) => [item.value, outcomeOf(item)]))
      .toEqual([
        [1, Right.of(10)],
        [2, Right.of(20)],
        [3, Right.of(30)],
      ]);
    expect(ended)
      .toEqual([{ ok: undefined }]);
  });

  test("the stream does not end while a task is still running", () => {
    const first = waiting<number, string>();
    const source = Stream.fromIterable([1]);
    const { items, ended } = collect(switchMap(source, () => first.task));
    expect(ended)
      .toEqual([]);
    first.settle.ok?.(7);
    expect(items.map((item) => outcomeOf(item)))
      .toEqual([Right.of(7)]);
    expect(ended)
      .toEqual([{ ok: undefined }]);
  });

  test("a newer value cancels the running task, which is reported as Superseded", () => {
    const tasks = [waiting<string, string>(), waiting<string, string>()];
    const source = Stream.fromIterable([1, 2]);
    let index = 0;
    const { items } = collect(switchMap(source, () => tasks[index++]!.task));
    expect(tasks[0]!.cancelled())
      .toBe(1);
    expect(items.map((item) => [item.value, outcomeOf(item)]))
      .toEqual([[1, Left.of(Superseded.of())]]);
    tasks[1]!.settle.ok?.("second");
    expect(items.map((item) => [item.value, outcomeOf(item)])
      .at(-1))
      .toEqual([2, Right.of("second")]);
  });

  test("a task that fails is an item with a Left outcome, and the stream goes on", () => {
    const source = Stream.fromIterable([1, 2]);
    const { items, ended } = collect(
      switchMap(source, (n) => (n === 1 ? fail("broken") : succeed(n))),
    );
    expect(items.map((item) => [item.value, outcomeOf(item)]))
      .toEqual([
        [1, Left.of("broken")],
        [2, Right.of(2)],
      ]);
    expect(ended)
      .toEqual([{ ok: undefined }]);
  });

  test("a failure of the source fails the stream, and cancels the running task", () => {
    const running = waiting<number, string>();
    const subject = Stream.hot<number, void, string>((observer) => {
      observer.next?.(Right.of(1));
      observer.end?.(Left.of("source broke"));
      return () => {};
    });
    const { ended } = collect(switchMap(subject, () => running.task));
    expect(running.cancelled())
      .toBe(1);
    expect(ended)
      .toEqual([{ error: "source broke" }]);
  });

  test("an error item of the source is passed on as a failed item, and the stream goes on", () => {
    const failed: unknown[] = [];
    const ends: unknown[] = [];
    const subject = Stream.hot<number, void, string>((observer) => {
      observer.next?.(Right.of(1));
      observer.next?.(Left.of("bad item"));
      observer.end?.(Right.of(undefined));
      return () => {};
    });
    subscribe(switchMap(subject, (value) => succeed(value)), {
      next: (item) => {
        match(item, {
          Left: (error) => failed.push(error),
          Right: () => {},
        });
      },
      end: (result) => ends.push(result),
    });
    expect(failed)
      .toEqual(["bad item"]);
    expect(ends.length)
      .toBe(1);
  });

  test("no task is started for a value once unsubscribed from an item handler", () => {
    const started: number[] = [];
    let emit: ((value: number) => void) | undefined;
    const subject = Stream.hot<number, void, never>((observer) => {
      emit = (value) => observer.next?.(Right.of(value));
      return () => {};
    });
    const cancel = subscribe(switchMap(subject, (value) => {
      started.push(value);
      return fromComputation<number, never>(() => () => {});
    }), {
      // The Superseded item of value 1 arrives while value 2's effects are still being made.
      next: () => cancel(),
    });
    emit?.(1);
    emit?.(2);
    expect(started)
      .toEqual([1]);
  });

  test("unsubscribing cancels the running task", () => {
    const running = waiting<number, string>();
    const source = Stream.fromIterable([1]);
    const { cancel } = collect(switchMap(source, () => running.task));
    cancel();
    expect(running.cancelled())
      .toBe(1);
  });

  test("unsubscribing when no task is running cancels nothing", () => {
    const source = Stream.fromIterable<number>([]);
    const { cancel, ended } = collect(switchMap(source, (n) => succeed(n)));
    expect(ended)
      .toEqual([{ ok: undefined }]);
    expect(() => cancel())
      .not.toThrow();
  });

  test("a throwing step ends the stream with its Error, and cancels the source and the running task", () => {
    const values = Emitter.create<number>();
    const cancelled: number[] = [];
    const events: string[] = [];
    run(
      switchMap(values.stream, (value) => {
        if (value === 2) {
          throw new Error("boom");
        }
        return fromComputation<number, never>(() => () => {
          cancelled.push(value);
        });
      }),
      {
        next: (item) => events.push(`item ${item.value}`),
        error: (error) => events.push(error.message),
      },
    );
    values.emit(1);
    values.emit(2);
    values.emit(3);
    // Value 2 supersedes task 1 (an item), then its step throws.
    expect(events)
      .toEqual(["item 1", "boom"]);
    expect(cancelled)
      .toEqual([1]);
  });

  test("a throwing step of a cold source ends the stream with its Error", () => {
    const events: string[] = [];
    run(
      switchMap(Stream.fromIterable([1, 2]), (value) => {
        if (value === 1) {
          throw new Error("boom");
        }
        return succeed(value);
      }),
      {
        next: (item) => events.push(`item ${item.value}`),
        error: (error) => events.push(error.message),
      },
    );
    expect(events)
      .toEqual(["boom"]);
  });

  test("a superseded task that settles late, ignoring its cancel, is not reported again", () => {
    const values = Emitter.create<number>();
    const settles: { ok?: (value: number) => void }[] = [];
    const events: string[] = [];
    run(
      switchMap(values.stream, () => {
        const settle: { ok?: (value: number) => void } = {};
        settles.push(settle);
        // This task ignores cancellation: it only settles when told to.
        return fromComputation<number, never>((ok) => {
          settle.ok = ok;
        });
      }),
      {
        next: (item) => events.push(`${item.value}: ${item.outcome.constructor.name}`),
      },
    );
    values.emit(1);
    values.emit(2);
    settles[0]?.ok?.(10);
    settles[1]?.ok?.(20);
    expect(events)
      .toEqual(["1: Left", "2: Right"]);
  });

  test("a task that settles after unsubscribing, ignoring its cancel, is not reported", () => {
    const values = Emitter.create<number>();
    let settleLate: ((value: number) => void) | undefined;
    const events: unknown[] = [];
    const cancel = subscribe(
      switchMap(values.stream, () =>
        fromComputation<number, never>((ok) => {
          settleLate = ok;
        })),
      { next: (item) => events.push(item) },
    );
    values.emit(1);
    cancel();
    settleLate?.(5);
    expect(events)
      .toEqual([]);
  });

  test("a value pushed by a task while it starts supersedes it, and its late cancel still runs", () => {
    let push: ((value: number) => void) | undefined;
    const source = Stream.from<number, void, never>((sink) => {
      push = (value) => sink.next(Right.of<number, never>(value));
    });
    const cancelled: number[] = [];
    const events: string[] = [];
    run(
      switchMap(source, (value) =>
        fromComputation<number, never>(() => {
          if (value === 1) {
            push?.(2);
          }
          return () => {
            cancelled.push(value);
          };
        })),
      { next: (item) => events.push(`${item.value}: ${item.outcome.constructor.name}`) },
    );
    push?.(1);
    expect(events)
      .toEqual(["1: Left"]);
    expect(cancelled)
      .toEqual([1]);
  });

  test("a failure of the source after the stream failed is ignored", () => {
    const source = Stream.from<number, void, Error>((sink) => {
      sink.next(Right.of<number, Error>(1));
      sink.end(Left.of<Error, void>(new Error("late")));
    });
    const events: string[] = [];
    run(
      switchMap(source, () => {
        throw new Error("boom");
      }),
      { error: (error) => events.push(error.message) },
    );
    expect(events)
      .toEqual(["boom"]);
  });
});
