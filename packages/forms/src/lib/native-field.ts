// NativeField: the form host of a native `input`, `textarea` or `select`. It declares itself as the
// FIELD_HOST of its element, so a `[field]` on the element shows the form's value, and the user's
// changes go back into the form.
//
//   <input [field]="f.name">
//   <input type="checkbox" [field]="f.subscribed">
//   <select [field]="f.country"></select>
//
// What it reads and writes depends on the control: `checked` for a checkbox or radio button,
// `valueAsNumber` for a number input, and `value` for the rest. It changes the element through the
// renderer, and reads the element back after each write, so `value` is what the element kept.

import {
  Directive,
  ElementRef,
  inject,
  provide,
  RENDERER,
  type ReadonlySignal,
  signal,
} from "@tinker/core";
import { FIELD_HOST, type FieldHost } from "./field-host.ts";
import type { FieldError } from "./form.ts";

/** The controls a NativeField can be on. */
type NativeControl = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

/**
 * Whether the control holds a boolean (a checkbox or a radio button).
 *
 * @param element The control.
 * @returns Whether it is a checkbox or a radio button.
 */
const isCheckable = (element: NativeControl): element is HTMLInputElement =>
  element instanceof HTMLInputElement && (element.type === "checkbox" || element.type === "radio");

/**
 * What the control shows, as the form reads it: `checked`, `valueAsNumber` or `value`.
 *
 * @param element The control.
 * @returns The control's value.
 */
const readValue = (element: NativeControl): unknown => {
  if (isCheckable(element)) {
    return element.checked;
  }
  if (isNumber(element)) {
    return element.valueAsNumber;
  }
  return element.value;
};

/**
 * Whether the control is a number input.
 *
 * @param element The control.
 * @returns Whether it is an `input` of type number.
 */
const isNumber = (element: NativeControl): element is HTMLInputElement =>
  element instanceof HTMLInputElement && element.type === "number";

/**
 * The number a value stands for in a number input: an empty value is not a number (`NaN`), and any
 * other value is converted with `Number`.
 *
 * @param value The value from the form.
 * @returns The number, or `NaN` for an empty value or one that is not a number.
 */
const toNumber = (value: unknown): number =>
  value === null || value === undefined || value === "" ? Number.NaN : Number(value);

/**
 * The property of the control that holds the value a write sets: `checked` for a checkbox or radio
 * button, otherwise `value`.
 *
 * @param element The control.
 * @returns The property's name.
 */
const writtenProperty = (element: NativeControl): "checked" | "value" =>
  isCheckable(element) ? "checked" : "value";

/**
 * The form's host of a native control: it holds the control's value as a signal, and the
 * directive is that host.
 */
@Directive({
  selector: "input[field], textarea[field], select[field]",
  providers: [provide(FIELD_HOST, { useFactory: () => inject(NativeField) })],
  host: {
    "(input)": "onChange()",
    "(change)": "onChange()",
  },
})
/**
 * The form host of a native `input`, `textarea` or `select`: `value` is the control's value, kept
 * current when the user changes it; `setValue` shows a value from the form; `setDisabled` disables
 * the control.
 */
export class NativeField implements FieldHost<unknown> {
  private readonly element = inject(ElementRef).nativeElement as NativeControl;
  private readonly renderer = inject(RENDERER);
  private readonly current = signal<unknown>(readValue(this.element));

  /** The control's value, as the form reads it. */
  readonly value: ReadonlySignal<unknown> = this.current.asReadonly();

  private readonly touchedState = signal(false);
  private readonly pristineState = signal(true);
  private readonly disabledState = signal(false);
  private readonly errorsState = signal<readonly FieldError[]>([]);

  /** Whether the user left the control. */
  readonly touched: ReadonlySignal<boolean> = this.touchedState.asReadonly();
  /** Whether the user never changed the control. */
  readonly pristine: ReadonlySignal<boolean> = this.pristineState.asReadonly();
  /** Whether the control is disabled. */
  readonly disabled: ReadonlySignal<boolean> = this.disabledState.asReadonly();
  /** The errors of the control's field. */
  readonly errors: ReadonlySignal<readonly FieldError[]> = this.errorsState.asReadonly();

  /**
   * Sets `touched`, which the form changes when the user leaves the control.
   *
   * @param touched Whether the control was touched.
   */
  setTouched(touched: boolean): void {
    this.touchedState.set(touched);
  }

  /**
   * Sets `pristine`, which the form changes when the user changes the control.
   *
   * @param pristine Whether the user never changed the control.
   */
  setPristine(pristine: boolean): void {
    this.pristineState.set(pristine);
  }

  /**
   * Shows the errors of the field: while there are any, the control is `:invalid` (the browser's
   * own invalid state, with the first error's message), and `aria-invalid` is set. With none, the
   * control is valid again.
   *
   * @param errors The errors of the field.
   */
  setErrors(errors: readonly FieldError[]): void {
    this.errorsState.set(errors);
    const first = errors[0];
    this.element.setCustomValidity(first === undefined ? "" : first.message ?? first.kind);
    if (first === undefined) {
      this.renderer.removeAttribute(this.element, "aria-invalid");
    } else {
      this.renderer.setAttribute(this.element, "aria-invalid", "true");
    }
  }

  /**
   * Shows `value` in the control, then keeps what the control actually holds.
   *
   * @param value The value to show.
   */
  setValue(value: unknown): void {
    // A number input holds a number: the value is converted, and written only when the control
    // does not already show it (so a partial entry such as "1." is not cleared).
    const next = isNumber(this.element) ? toNumber(value) : value;
    if (!Object.is(readValue(this.element), next)) {
      const written = isNumber(this.element) && Number.isNaN(next) ? "" : next;
      this.renderer.setProperty(this.element, writtenProperty(this.element), written);
    }
    this.current.set(readValue(this.element));
  }

  /**
   * Disables the control, or enables it.
   *
   * @param disabled Whether the control is disabled.
   */
  setDisabled(disabled: boolean): void {
    this.disabledState.set(disabled);
    this.renderer.setProperty(this.element, "disabled", disabled);
  }

  /** The user changed the control: `value` becomes what it now holds. */
  onChange(): void {
    this.current.set(readValue(this.element));
  }
}
