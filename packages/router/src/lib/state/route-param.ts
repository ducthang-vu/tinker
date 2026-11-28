// routeParam: a param of the route a component is shown for, as a signal. The component gets its
// own ActivatedRoute from its outlet. A changed param replaces that instance, so the component is
// made again, and the value never changes under a mounted component.

import { computed, inject, type ReadonlySignal } from "@tinker/core";
import { ActivatedRoute } from "./activated-route.ts";

/**
 * The value of a param of the route the component is shown for. Call it in an injection context,
 * such as a field initializer. It throws when the route has no param with that name, since that is
 * a mistake in the route table, and when the URL gives the param no value.
 *
 * @example
 * ```ts
 * // For the route { path: ":id", component: Todo }, with the URL /7
 * class Todo {
 *   readonly id = routeParam("id"); // "7"
 * }
 * ```
 *
 * @param name The name of the param, without the `:`.
 * @returns A read-only signal of the param's value.
 * @throws When the route has no param with that name, or the URL gives it no value.
 */
export function routeParam(name: string): ReadonlySignal<string> {
  const activated = inject(ActivatedRoute);
  const path = activated.route.path;
  if (path !== `:${name}`) {
    throw new Error(`The route "${path}" has no param "${name}"`);
  }
  return computed(() => {
    const value = activated.params[name];
    if (value === undefined) {
      throw new Error(`The URL gives no value for the param "${name}"`);
    }
    return value;
  });
}
