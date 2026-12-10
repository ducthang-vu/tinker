// Transfer state: values a server render hands to the browser, so the browser's first render
// reuses them instead of loading them again. It is a map from a key to a JSON value, one per app.
//
// On the server, renderToString provides a recording store: code that loaded a value sets it
// under its key, and the store is written into the page as one JSON script. In the browser, the
// engine's store reads that script; code asks it for its key before loading. bootstrap clears
// the store once the app's first render has settled, so later loads go to their source.
//
//   const state = inject(TransferState);
//   state.set("GET /api/todos", todos);   // on the server
//   state.get("GET /api/todos");          // in the browser: Some(todos), or None
//
// The script is readable in the page's source, as the page itself is: a value set here must be
// one the page's user may see.

import { Injectable } from "../di/index.ts";
import { fromNullable, map, type Maybe } from "@tinker/functional";

/** The id of the script that carries the transferred values in the page. */
export const TRANSFER_STATE_ID = "tk-transfer-state";

/** The characters a JSON text in a script escapes, so the text cannot end the script. */
const UNSAFE = /[<>&\u2028\u2029]/g;

@Injectable()
/**
 * The values a server render hands to the browser, by key. The engine provides one per app.
 *
 * @privateAPI For Tinker's own packages, such as `httpResource`'s `transfer` option, which an app
 *   should use instead.
 */
export class TransferState {
  /**
   * An empty store, or one of `entries`. Use `recording` or `fromPage` instead: the engine and
   * renderToString do.
   *
   * @param entries The values, by key.
   * @param recording Whether `set` stores values: only on the server.
   */
  constructor(
    private readonly entries: Map<string, { readonly value: unknown }> = new Map(),
    readonly recording = false,
  ) {}

  /**
   * A store that records what the app sets, to write into the page: the server's.
   *
   * @returns An empty recording store.
   */
  static recording(): TransferState {
    return new TransferState(new Map(), true);
  }

  /**
   * The store of the values a server wrote into `page`: the browser's. Without a page, or without
   * the script, or with a script that is not a JSON object, it is empty.
   *
   * @param page The page, or `null` where there is none.
   * @returns The store, which records nothing.
   */
  static fromPage(page: Document | null): TransferState {
    const text = page?.getElementById(TRANSFER_STATE_ID)?.textContent ?? "";
    return new TransferState(new Map(Object.entries(parsedObject(text))
      .map(([key, value]) => [key, { value }])), false);
  }

  /**
   * The value set under `key`.
   *
   * @param key The key.
   * @returns The value, or None when nothing is set under the key.
   */
  get(key: string): Maybe<unknown> {
    return map(fromNullable(this.entries.get(key)), (entry) => entry.value);
  }

  /**
   * Sets `value` under `key`, when the store records; otherwise does nothing.
   *
   * @param key The key.
   * @param value The value: JSON data, since it is written into the page as JSON.
   */
  set(key: string, value: unknown): void {
    if (this.recording) {
      this.entries.set(key, { value });
    }
  }

  /** Removes every value. */
  clear(): void {
    this.entries.clear();
  }

  /**
   * Whether no value is set.
   *
   * @returns `true` when the store is empty.
   */
  empty(): boolean {
    return this.entries.size === 0;
  }

  /**
   * The values as the text of a script: a JSON object, with `<`, `>`, `&`, U+2028 and U+2029
   * escaped, so no value can end the script or start a tag.
   *
   * @returns The script's text.
   */
  toScriptText(): string {
    const values = Object.fromEntries([...this.entries]
      .map(([key, entry]) => [key, entry.value]));
    return JSON.stringify(values)
      .replace(UNSAFE, (char) => `\\u${char.charCodeAt(0)
        .toString(16)
        .padStart(4, "0")}`);
  }
}

/**
 * The JSON object in `text`.
 *
 * @param text The script's text.
 * @returns Its entries, or none when it is not a JSON object.
 */
function parsedObject(text: string): Readonly<Record<string, unknown>> {
  try {
    const parsed: unknown = JSON.parse(text);
    return typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)
      ? parsed as Record<string, unknown>
      : {};
  } catch {
    return {};
  }
}

/** The part of the pending tasks `clearWhenSettled` reads. */
interface Pending {
  idle(): boolean;
  whenIdle(): Promise<void>;
}

/** What `clearWhenSettled` schedules its check with: the app's tick scheduler. */
interface Scheduler {
  schedule(run: () => void): void;
}

/**
 * Clears `state` once the app's first render has settled: no work is pending, and the render
 * that work scheduled has run, so every resource of that render has read its value. Work that a
 * render starts (a lazy route, a child's request) delays it again.
 *
 * @param state The store to clear.
 * @param pending The app's pending tasks.
 * @param scheduler The app's tick scheduler, whose next tick runs after the render.
 */
export function clearWhenSettled(
  state: TransferState,
  pending: Pending,
  scheduler: Scheduler,
): void {
  void pending.whenIdle()
    .then(() => scheduler.schedule(() =>
      pending.idle() ? state.clear() : clearWhenSettled(state, pending, scheduler)));
}
