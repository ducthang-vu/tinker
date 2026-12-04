// FormRoot: the directive that connects a `<form>` element to a form. It holds the form's root in
// its `form` input, and submits the form when the user presses submit, the same as `submit(f)`:
//
//   <form [form]="f">
//     <input [field]="f.name">
//     <button>Save</button>
//   </form>
//
// The browser's own submit is stopped, and its own validation is turned off (`novalidate`), so the
// form's validators are the only ones shown.

import { Directive, input } from "@tinker/core";
import { type Form, fromUi, submit } from "./form.ts";

@Directive({
  selector: "form[form]",
  host: {
    "(submit)": "onSubmit($event)",
    "[attr.novalidate]": "''",
  },
})
/**
 * The form of a `<form>` element: pressing submit submits the form, and the browser does not send
 * the form itself.
 */
export class FormRoot {
  /** The root of the form's tree. Bound from the template. */
  readonly form = input<Form<unknown>>();

  /**
   * The user pressed submit: the browser does not submit the element, and the form is submitted.
   *
   * @param event The submit event.
   */
  onSubmit(event: Event): void {
    event.preventDefault();
    fromUi(() => submit(this.form()));
  }
}
