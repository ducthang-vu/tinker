// ViewBoundary: a component's boundary for the updates of its views.
//
// A component that fails to create is lost alone (see ComponentFactory.createPrepared). This is
// the same rule for later: when an update of its template, or of a block in it, throws, the
// error is reported for that component and not thrown, so the rest of the page keeps updating.
// The component keeps what it last rendered, and renders again when a signal it read changes:
// its watch keeps the signals read before the throw.
//
//   const node = { owner, boundary: new ViewBoundary(report) };
//   watch(() => guard(node, () => template.update()), scheduler);

import { toError } from "@tinker/functional";

/** A component's boundary: an update that throws is reported, not thrown. */
export class ViewBoundary {
  /** @param report Told of each error an update throws. */
  constructor(private readonly report: (error: Error) => void) {}

  /** Run `update`; a throw is reported. */
  run(update: () => void): void {
    try {
      update();
    } catch (error) {
      this.report(toError(error));
    }
  }
}

/** What a view needs to be guarded: the boundary of its component, if it has one. */
export interface Bounded {
  readonly boundary?: ViewBoundary | undefined;
}

/** Run `update` within the boundary of `node`'s component; with none, as it is. */
export function guard(node: Bounded, update: () => void): void {
  if (node.boundary === undefined) {
    update();
    return;
  }
  node.boundary.run(update);
}
