// routeQuery and routeFragment: the query and the fragment of the URL the router is at, as signals.
// They belong to the whole URL, not to one route, so they are read from the router's URL. A
// navigation that does not change a value does not notify its readers.

import { computed, inject, type ReadonlySignal } from "@tinker/core";
import { fromNullable, isEqual, type Maybe } from "@tinker/functional";
import { Router } from "../router/router.ts";

/**
 * The query of the URL the router is at: every key and its value. A URL with no query gives an
 * empty object, so a missing key is simply absent from it.
 *
 * @example
 * ```ts
 * // For the URL /todos?tab=done
 * const query = routeQuery(); // { tab: "done" }
 * query().tab;                // "done"
 * ```
 *
 * @returns A signal of the query.
 */
export function routeQuery(): ReadonlySignal<Readonly<Record<string, string>>> {
  const router = inject(Router);
  return computed(() => router.url().query, sameQuery);
}

/**
 * Whether two queries have the same keys with the same values. Each navigation makes a new query
 * object, so the readers are notified only when the query really changed.
 *
 * @param a The first query.
 * @param b The second query.
 * @returns true when the queries are the same.
 */
function sameQuery(
  a: Readonly<Record<string, string>>,
  b: Readonly<Record<string, string>>,
): boolean {
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((key) => a[key] === b[key]);
}

/**
 * The fragment of the URL the router is at, without its `#`. A URL without a fragment gives None.
 *
 * @example
 * ```ts
 * // For the URL /guide#install
 * const section = routeFragment(); // Some("install")
 * ```
 *
 * @returns A signal of the fragment, or None when the URL has none.
 */
export function routeFragment(): ReadonlySignal<Maybe<string>> {
  const router = inject(Router);
  return computed(
    () => fromNullable(router.url().fragment),
    (a, b) => isEqual(a, b),
  );
}
