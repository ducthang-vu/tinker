// FieldHost: what a form field needs from the element or component it is on, and nothing more.
//
// - `value`: the value the host shows, as a signal. The host keeps it current when the user changes
//   the element; the form reads it to update the model.
// - `setValue`: the form writes a value into the host, when the model changes. The host shows it,
//   and reports the value it actually kept through `value`.
// - `setDisabled` (optional): the form disables the host. A host with no disabled state omits it.
//
// A component that is a field provides itself under FIELD_HOST. A factory, not `useExisting`: the
// class is not defined yet where its own decorator runs.
//
//   @Component({
//     selector: "tk-rating",
//     providers: [provide(FIELD_HOST, { useFactory: () => inject(Rating) })],
//   })
//   class Rating implements FieldHost<number> {
//     readonly value = model(0);
//     setValue(value: number): void {
//       this.value.set(value);
//     }
//   }

import { InjectionToken, type ReadonlySignal } from "@tinker/core";

/** An element or component that a form field can show and change. */
export interface FieldHost<A> {
  /** The value the host shows. It changes when the user changes the host. */
  readonly value: ReadonlySignal<A>;
  /** Show `value`. The host reports the value it kept through `value`. */
  setValue(value: A): void;
  /** Disable or enable the host. Omitted by a host that has no disabled state. */
  setDisabled?(disabled: boolean): void;
}

/** The host of a form field, provided by the component or element the field is on. */
export const FIELD_HOST = new InjectionToken<FieldHost<unknown>>("FIELD_HOST");
