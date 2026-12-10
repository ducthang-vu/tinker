import { expect, test } from "vitest";
import { Emitter } from "./emitter.ts";
import { run, Stream } from "./stream.ts";
import { scan } from "./scan.ts";

/** Runs the stream and collects its items, and whether it ended. */
function collect<T, R>(stream: Stream<T, R, Error>): { items: T[]; ended: boolean } {
  const result = { items: [] as T[], ended: false };
  run(stream, {
    next: (value) => {
      result.items.push(value);
    },
    ok: () => {
      result.ended = true;
    },
  });
  return result;
}

test("emits the accumulated value for each value of the source", () => {
  const numbers = Emitter.create<number>();
  const sums: number[] = [];
  run(scan(numbers.stream, (sum, value) => sum + value, 0), {
    next: (value) => {
      sums.push(value);
    },
  });
  numbers.emit(1);
  numbers.emit(2);
  numbers.emit(3);
  expect(sums)
    .toEqual([1, 3, 6]);
});

test("emits nothing before the source emits", () => {
  const numbers = Emitter.create<number>();
  const { items } = collect(scan(numbers.stream, (sum, value) => sum + value, 10));
  expect(items)
    .toEqual([]);
});

test("ends when the source ends", () => {
  const numbers = Emitter.create<number>();
  const result = collect(scan(numbers.stream, (sum, value) => sum + value, 0));
  numbers.complete(undefined);
  expect(result.ended)
    .toBe(true);
});

test("an error of the source passes through, and the accumulated value is kept", () => {
  const numbers = Emitter.create<number, void, string>();
  const seen: string[] = [];
  run(scan(numbers.stream, (sum, value) => sum + value, 0), {
    next: (value) => {
      seen.push(`value ${value}`);
    },
    error: (error) => {
      seen.push(`error ${error}`);
    },
  });
  numbers.emit(2);
  numbers.emitError("boom");
  numbers.emit(3);
  expect(seen)
    .toEqual(["value 2", "error boom", "value 5"]);
});

test("a throwing step ends the stream with its Error, and the source is not read further (hot)", () => {
  const numbers = Emitter.create<number>();
  const events: string[] = [];
  run(
    scan(numbers.stream, (sum, value) => {
      if (value === 2) {
        throw new Error("boom");
      }
      return sum + value;
    }, 0),
    {
      next: (value) => events.push(`item ${value}`),
      error: (error) => events.push(error.message),
    },
  );
  numbers.emit(1);
  numbers.emit(2);
  numbers.emit(3);
  expect(events)
    .toEqual(["item 1", "boom"]);
});

test("a throwing step ends a cold stream with its Error", () => {
  const events: string[] = [];
  run(
    scan(Stream.fromIterable([1, 2, 3]), (sum, value) => {
      if (value === 2) {
        throw new Error("boom");
      }
      return sum + value;
    }, 0),
    {
      next: (value) => events.push(`item ${value}`),
      error: (error) => events.push(error.message),
    },
  );
  expect(events)
    .toEqual(["item 1", "boom"]);
});
