// RouterLinkActive: adds a class to a link while its destination is the current path. It sits on
// the same element as a RouterLink, and reads that link's destination, so it needs a `routerlink`.
// The class is set on the element as the link's state changes, and removed when it stops being
// active.

import { computed, Directive, Effect, ElementRef, input, inject } from "@tinker/core";
import type { AppPath } from "../destination/app-path.ts";
import { Router } from "../router/router.ts";
import { RouterLink } from "./router-link.ts";

/** How a link's destination is compared with the current path. */
export interface ActiveOptions {
  /** `subset` (the default) is active on the link's path and its children; `exact` only on it. */
  readonly paths: "subset" | "exact";
  /** Whether the query must be the same as the link's, as well as the path. */
  readonly mustMatchQuery: boolean;
  /** Whether the fragment must be the same as the link's, as well as the path. */
  readonly mustMatchFragment: boolean;
}

/**
 * Whether the current path is active for a link to `link`: its segments are a prefix of the
 * current ones (or equal, for `exact`), and the query and fragment match when asked.
 *
 * @param link The link's destination.
 * @param current The router's committed path.
 * @param options What must match.
 * @returns True when the link is active.
 */
export function isActive(link: AppPath, current: AppPath, options: ActiveOptions): boolean {
  const linkValues = link.segments.map((segment) => segment.value);
  const currentValues = current.segments.map((segment) => segment.value);
  const prefixMatches = linkValues.every((value, index) => value === currentValues[index]);
  const pathMatches = options.paths === "exact"
    ? prefixMatches && linkValues.length === currentValues.length
    : prefixMatches && linkValues.length <= currentValues.length;
  if (!pathMatches) {
    return false;
  }
  if (options.mustMatchQuery && !sameQuery(link.query, current.query)) {
    return false;
  }
  return !options.mustMatchFragment || link.fragment === current.fragment;
}

/**
 * Whether two queries have the same names with the same values.
 *
 * @param left One query.
 * @param right The other query.
 * @returns True when the queries are equal.
 */
function sameQuery(
  left: Readonly<Record<string, string>>,
  right: Readonly<Record<string, string>>,
): boolean {
  const names = Object.keys(left);
  return names.length === Object.keys(right).length
    && names.every((name) => right[name] === left[name]);
}

@Directive({ selector: "a[routerLinkActive]" })
/**
 * Adds the classes of `routerLinkActive` to the link while it is active. Its options choose what
 * must match besides the path. It needs the link's `RouterLink` on the same element.
 */
export class RouterLinkActive {
  /** The class names added while the link is active, separated by spaces. */
  readonly routerLinkActive = input.optional<string>("");
  /** Whether the path must be the link's own, not the link's path and its children. */
  readonly routerLinkActiveExact = input.optional<boolean>(false);
  /** Whether the query must be the link's query as well as the path. */
  readonly mustMatchQuery = input.optional<boolean>(false);
  /** Whether the fragment must be the link's fragment as well as the path. */
  readonly mustMatchFragment = input.optional<boolean>(false);

  private readonly link = inject(RouterLink);
  private readonly router = inject(Router);
  private readonly host = inject(ElementRef<HTMLElement>);
  private applied: readonly string[] = [];

  /** Whether the link is active now. False when the link has no destination. */
  private readonly active = computed(() => {
    const destination = this.link.destination();
    if (destination === undefined) {
      return false;
    }
    return isActive(destination, this.router.url(), {
      paths: this.routerLinkActiveExact() ? "exact" : "subset",
      mustMatchQuery: this.mustMatchQuery(),
      mustMatchFragment: this.mustMatchFragment(),
    });
  });

  /** Adds the classes while the link is active, and removes them when it is not. */
  @Effect() private sync(): void {
    const names = this.routerLinkActive()
      .split(/\s+/)
      .filter((name) => name !== "");
    const classes = this.host.nativeElement.classList;
    const now = this.active() ? names : [];
    for (const name of this.applied) {
      classes.toggle(name, now.includes(name));
    }
    for (const name of now) {
      classes.add(name);
    }
    this.applied = now;
  }
}
