// FieldHost: what a form field needs from the element or component it is on, and nothing more.
//
// - `value`: the value the host shows, as a signal. The host keeps it current when the user changes
//   the element; the form reads it to update the model.
// - `setValue`: the form writes a value into the host, when the model changes. The host shows it,
//   and reports the value it actually kept through `value`.
// - `touched`, `pristine`, `disabled` (optional): what the form knows about the field, as signals
//   the host reads to show it. The form changes each one through its setter (`setTouched`,
//   `setPristine`, `setDisabled`). The host never changes them itself. A host that shows none of
//   them omits both.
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
import type { FieldError } from "./form.ts";

/** An element or component that a form field can show and change. */
export interface FieldHost<A> {
  /** The value the host shows. It changes when the user changes the host. */
  readonly value: ReadonlySignal<A>;
  /** Show `value`. The host reports the value it kept through `value`. */
  setValue(value: A): void;
  /** Whether the field was touched: the user left it. Shown by the host. */
  readonly touched?: ReadonlySignal<boolean>;
  /** Set `touched`. Called by the form. */
  setTouched?(touched: boolean): void;
  /** Whether the user never changed the field. Shown by the host. */
  readonly pristine?: ReadonlySignal<boolean>;
  /** Set `pristine`. Called by the form. */
  setPristine?(pristine: boolean): void;
  /** Whether the field is disabled. Shown by the host. */
  readonly disabled?: ReadonlySignal<boolean>;
  /** Set `disabled`. Called by the form; the host disables itself. */
  setDisabled?(disabled: boolean): void;
  /** The errors of the field. Shown by the host: a native control becomes `:invalid`. */
  readonly errors?: ReadonlySignal<readonly FieldError[]>;
  /** Set `errors`. Called by the form whenever they change. */
  setErrors?(errors: readonly FieldError[]): void;
}

/** The host of a form field, provided by the component or element the field is on. */
export const FIELD_HOST = new InjectionToken<FieldHost<unknown>>("FIELD_HOST");
