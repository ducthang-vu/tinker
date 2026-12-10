import { expect, test } from "vitest";
import { PendingTasks } from "./pending-tasks.ts";

test("is idle with no task, and waits for each task added", async () => {
  const pending = new PendingTasks();
  expect(pending.idle())
    .toBe(true);
  await pending.whenIdle();
  const first = pending.add();
  const second = pending.add();
  let idle = false;
  void pending.whenIdle()
    .then(() => {
      idle = true;
    });
  first();
  await Promise.resolve();
  expect(idle)
    .toBe(false);
  second();
  await Promise.resolve();
  expect(idle)
    .toBe(true);
  expect(pending.idle())
    .toBe(true);
});

test("a task marked done twice counts once", () => {
  const pending = new PendingTasks();
  const done = pending.add();
  const other = pending.add();
  done();
  done();
  expect(pending.idle())
    .toBe(false);
  other();
  expect(pending.idle())
    .toBe(true);
});
