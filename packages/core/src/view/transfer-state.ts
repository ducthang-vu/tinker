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
import { fromNullable, map, match, None, type Maybe, Some } from "@tinker/functional";
import { isDevBuild } from "../utils/dev-build.ts";
import { devWarning } from "../utils/dev-warning.ts";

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
    const script = page?.getElementById(TRANSFER_STATE_ID) ?? null;
    const entries = script === null ? [] : storedEntries(script.textContent ?? "");
    return new TransferState(new Map(entries), false);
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

/** A stored value, by key, as the store holds it. */
type StoredEntry = readonly [string, { readonly value: unknown }];

/**
 * The entries of a script's text. A text that is not a JSON object is corrupt: it gives no
 * entries, and in a development build a warning says so.
 *
 * @param text The script's text.
 * @returns The entries, or none when the text is corrupt.
 */
function storedEntries(text: string): StoredEntry[] {
  return match<Readonly<Record<string, unknown>>, StoredEntry[]>(parsedObject(text), {
    Some: (object) => Object.entries(object)
      .map(([key, value]) => [key, { value }] as const),
    None: () => {
      if (isDevBuild()) {
        devWarning(`The transfer state script (#${TRANSFER_STATE_ID}) is corrupt, so the `
          + "browser ignores the server's transferred values and loads them again.");
      }
      return [];
    },
  });
}

/**
 * The JSON object in `text`.
 *
 * @param text The script's text.
 * @returns Some of its value, or None when it is not a JSON object.
 */
function parsedObject(text: string): Maybe<Readonly<Record<string, unknown>>> {
  return match<unknown, Maybe<Readonly<Record<string, unknown>>>>(parsedJson(text), {
    Some: (parsed) => isJsonObject(parsed) ? Some.of(parsed) : None.of(),
    None: () => None.of(),
  });
}

/**
 * The JSON value in `text`.
 *
 * @param text The text to parse.
 * @returns Some of the value, or None when the text is not JSON. This is the one place that
 *   catches: JSON.parse reports its failure by throwing.
 */
function parsedJson(text: string): Maybe<unknown> {
  try {
    const parsed: unknown = JSON.parse(text);
    return Some.of(parsed);
  } catch {
    return None.of();
  }
}

/**
 * Whether `value` is a JSON object: not an array, and not null.
 *
 * @param value The value to check.
 * @returns True for a JSON object.
 */
function isJsonObject(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
