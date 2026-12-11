import { describe, expect, it } from "vitest";
import { Queue } from "./queue.ts";

/**
 * Pushes the items, drains them, and returns what came out, in order.
 *
 * @param queue The queue to drain.
 * @returns The items, in the order they were drained.
 */
function drainAll<T>(queue: Queue<T>): T[] {
  const out: T[] = [];
  for (const item of queue.drain()) {
    out.push(item);
  }
  return out;
}

describe("Queue", () => {
  it("drains nothing from an empty queue", () => {
    expect(drainAll(new Queue<number>()))
      .toEqual([]);
  });

  it("drains items first in, first out", () => {
    const queue = new Queue<number>();
    queue.push(1);
    queue.push(2);
    queue.push(3);
    expect(drainAll(queue))
      .toEqual([1, 2, 3]);
  });

  it("takes items pushed while draining, after the ones already waiting", () => {
    const queue = new Queue<string>();
    queue.push("a");
    queue.push("b");
    const seen: string[] = [];
    for (const item of queue.drain()) {
      seen.push(item);
      if (item === "a") {
        queue.push("c");
      }
    }
    expect(seen)
      .toEqual(["a", "b", "c"]);
  });

  it("keeps the order across the drops of taken slots", () => {
    const queue = new Queue<number>();
    const seen: number[] = [];
    for (let i = 0; i < 3000; i += 1) {
      queue.push(i);
      queue.push(i + 3000);
      for (const item of queue.drain()) {
        seen.push(item);
        break;
      }
    }
    for (const item of queue.drain()) {
      seen.push(item);
    }
    expect(seen)
      .toEqual(Array.from({ length: 3000 }, (_, index) => [index, index + 3000])
        .flat());
  });

  it("leaves the items after an early stop waiting", () => {
    const queue = new Queue<number>();
    queue.push(1);
    queue.push(2);
    queue.push(3);
    for (const item of queue.drain()) {
      if (item === 1) {
        break;
      }
    }
    expect(drainAll(queue))
      .toEqual([2, 3]);
  });

  it("drops everything on clear, taken or not", () => {
    const queue = new Queue<number>();
    queue.push(1);
    queue.push(2);
    queue.push(3);
    for (const item of queue.drain()) {
      expect(item)
        .toBe(1);
      break;
    }
    queue.clear();
    expect(drainAll(queue))
      .toEqual([]);
  });

  it("handles a long run of pushes and takes in order", () => {
    const queue = new Queue<number>();
    const seen: number[] = [];
    for (let round = 0; round < 3000; round += 1) {
      queue.push(round);
      if (round % 3 === 0) {
        for (const item of queue.drain()) {
          seen.push(item);
          break;
        }
      }
    }
    for (const item of queue.drain()) {
      seen.push(item);
    }
    expect(seen)
      .toEqual(Array.from({ length: 3000 }, (_, index) => index));
  });
});
