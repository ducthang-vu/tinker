// Pending work: what the app is still waiting for, such as a data request or a navigation. Each
// piece of work adds a task when it starts, and marks it done when it ends. A server waits until
// there is none before it reads the page's HTML (renderToString); in a browser nothing waits on it.
//
//   const done = inject(PendingTasks).add();
//   load().finally(done);

import { Injectable } from "../di/index.ts";

@Injectable()
/** The app's pending tasks. The engine provides one for the whole app. */
export class PendingTasks {
  private count = 0;
  private readonly waiting: (() => void)[] = [];

  /**
   * Adds a task.
   *
   * @returns The function that marks it done. Calling it again does nothing.
   */
  add(): () => void {
    this.count += 1;
    let done = false;
    return () => {
      if (done) {
        return;
      }
      done = true;
      this.count -= 1;
      if (this.count === 0) {
        for (const resolve of this.waiting.splice(0)) {
          resolve();
        }
      }
    };
  }

  /**
   * Whether no task is pending.
   *
   * @returns `true` when every task added is done.
   */
  idle(): boolean {
    return this.count === 0;
  }

  /**
   * Waits until no task is pending.
   *
   * @returns A promise that resolves when every task is done: at once when none is pending.
   */
  whenIdle(): Promise<void> {
    return this.count === 0
      ? Promise.resolve()
      : new Promise((resolve) => this.waiting.push(resolve));
  }
}
