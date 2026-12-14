// A mutation: a write, started by a call. Unlike a resource it has no inputs to watch, so it
// never cancels: a request that was sent may already have changed the server. Calls run in
// parallel, and the caller prevents overlap by checking `pending()` before calling.
//
//   const save = mutation((todo: Todo) => http.post("/todos", todo), { resource: todos,
//     onSuccess: (list, created) => [...list, created] });
//   save.mutate(todo);
//   save.outcome();   // "none" | "succeeded" | "failed": the last call to finish

import { run, Stream, type Task, use } from "@tinker/functional";
import { signal, type ReadonlySignal } from "../signals/index.ts";
import { asError, callOrFail } from "./call.ts";
import type { Resource } from "./resource.ts";

/** What a mutation's last finished call did. */
export type MutationOutcome = "none" | "succeeded" | "failed";

export interface MutationOptions<T, U> {
  /** The resource the write affects. */
  readonly resource?: Resource<U, unknown>;
  /** Update the resource from the response. Without it, the resource is reloaded. */
  readonly onSuccess?: (current: U, result: T) => U;
}

export interface Mutation<I, T, E = Error> {
  /** How many calls are in flight. */
  readonly pending: ReadonlySignal<number>;
  /** What the last call to finish did. */
  readonly outcome: ReadonlySignal<MutationOutcome>;
  /** The result of the last success. */
  readonly result: ReadonlySignal<T | undefined>;
  /** The error of the last failure. */
  readonly error: ReadonlySignal<E | undefined>;
  /** Start a call. Always allowed: calls run in parallel. */
  mutate(input: I): void;
  /** Back to "none", with no result and no error. In-flight calls are not affected. */
  reset(): void;
}

/**
 * A mutation: a write to the server, started by `mutate`. While it runs, `pending` counts the calls
 * in flight. On success the result is kept, and the resource it affects is updated from it, or
 * reloaded when there is no `onSuccess`.
 *
 * @param mutator Sends the write for one input, and returns a promise or a task of the result.
 * @param options The resource the write affects, and how its value is updated from the result.
 * @returns The mutation: `mutate`, `pending`, `result`, `error`, and `outcome`.
 * @example
 * ```ts
 * const save = mutation(
 *   (user: User) => fetch(`/users/${user.id}`, { method: "PUT", body: JSON.stringify(user) })
 *     .then((r) => r.json() as Promise<User>),
 *   {
 *     resource: users,
 *     onSuccess: (current, saved) => current.map((u) => (u.id === saved.id ? saved : u)),
 *   },
 * );
 * save.mutate({ id: 1, name: "Ada" });
 * ```
 */
export function mutation<I, T, E = Error, U = unknown>(
  mutator: (input: I) => PromiseLike<T> | Task<T, E | Error>,
  options: MutationOptions<T, U> = {},
): Mutation<I, T, E | Error> {
  const pending = signal(0);
  const outcome = signal<MutationOutcome>("none");
  const result = signal<T | undefined>(undefined);
  const error = signal<E | Error | undefined>(undefined);

  const succeed = (value: T): void => {
    pending.update((count) => count - 1);
    result.set(value);
    error.set(undefined);
    outcome.set("succeeded");
    const { resource, onSuccess } = options;
    if (resource) {
      if (onSuccess) {
        resource.set(onSuccess(resource.value(), value));
      } else {
        resource.reload();
      }
    }
  };

  const fail = (failure: E | Error): void => {
    pending.update((count) => count - 1);
    error.set(failure);
    outcome.set("failed");
  };

  /** Follows the call a mutator returned: a stream is run, a promise or task settles the call. */
  const send = (call: PromiseLike<T> | Task<T, E | Error>): void => {
    if (call instanceof Stream) {
      run(call, { next: succeed, error: fail });
    } else {
      call.then(succeed, (reason) => fail(asError(reason)));
    }
  };

  return {
    pending: () => pending(),
    outcome: () => outcome(),
    result: () => result(),
    error: () => error(),
    mutate(input: I): void {
      const started = callOrFail(() => mutator(input));
      pending.update((count) => count + 1);
      use(started, {
        Left: (failure) => fail(failure),
        Right: (call) => send(call),
      });
    },
    reset(): void {
      outcome.set("none");
      result.set(undefined);
      error.set(undefined);
    },
  };
}
