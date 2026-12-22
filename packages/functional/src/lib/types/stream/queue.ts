// Queue<T>: first in, first out, for the events a stream or an emitter has yet to deliver. Taking
// from the front moves a head index instead of shifting the array, and the slots already taken are
// dropped once they make up half of it. Each take costs amortized O(1): a drop copies only the
// items still waiting, and there are never more of them than takes since the last drop. A single
// take can copy many items, but the copies average out to a constant per take, however many wait.

/**
 * A first-in, first-out queue of items, drained in order by `drain`.
 *
 * Internal to the stream: it is not exported from the package.
 */
export class Queue<T> {
  /** The items, the taken ones before `head` included until they are dropped. */
  private items: T[] = [];
  /** The index of the next item to take. */
  private head = 0;

  /**
   * Adds an item at the back of the queue.
   *
   * @param item The item to add.
   */
  push(item: T): void {
    this.items.push(item);
  }

  /**
   * Takes the items off the front, one at a time, in the order they were pushed. An item pushed
   * while the loop runs (by the caller of the next item) is taken by the same loop, after the items
   * already waiting. The item is taken before the caller gets it, so when the caller stops early
   * (by a throw), the items after it stay in the queue.
   *
   * @returns The items, in order, until the queue is empty.
   */
  * drain(): Generator<T> {
    while (this.head < this.items.length) {
      // The index is below the length, so the slot holds an item: it was pushed there.
      const item = this.items[this.head] as T;
      this.head += 1;
      this.dropTaken();
      yield item;
    }
  }

  /**
   * Takes the first waiting item, or `undefined` when none waits. Used where the caller decides,
   * one item at a time, when the next item is handled (a flatMap that waits for its inner stream).
   *
   * @returns The first waiting item, or `undefined` when the queue is empty.
   */
  take(): T | undefined {
    if (this.head >= this.items.length) {
      return undefined;
    }
    const item = this.items[this.head] as T;
    this.head += 1;
    this.dropTaken();
    return item;
  }

  /**
   * Whether no item waits: every pushed item has been taken.
   *
   * @returns True when `take` would return `undefined`.
   */
  isEmpty(): boolean {
    return this.head >= this.items.length;
  }

  /** Removes every item, taken or not. */
  clear(): void {
    this.items = [];
    this.head = 0;
  }

  /**
   * Drops the taken slots once they make up half the array. Each drop copies only the items still
   * waiting, and at most as many as were taken since the last drop, so a take costs amortized O(1),
   * though a single drop can cost O(n) in the items waiting.
   */
  private dropTaken(): void {
    if (this.head * 2 >= this.items.length) {
      this.items = this.items.slice(this.head);
      this.head = 0;
    }
  }
}
