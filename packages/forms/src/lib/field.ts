// FormField: the directive that connects an element to one node of a form's tree. It holds the
// node in its `field` input, and keeps it in step with the element's host (its FIELD_HOST):
//
// - the node's value goes into the host (`setValue`), and the host's value goes into the node;
//   the user's `input` or `change` event on the element marks the node changed;
// - the node's touched, pristine and disabled states go into the host, through their setters;
// - the user leaving the element marks the node touched.
//
//   <input [field]="f.name">
//
// The node is a leaf when it stands for a field of the model (a string, a number, …), and not a
// record of further nodes: the form's tree is the source of truth, and this directive is the way
// it reaches the element.

import { Directive, Effects, inject, input } from "@tinker/core";
import { type FieldTree, fromUi, markChanged, markTouched } from "./form.ts";
import { FIELD_HOST } from "./field-host.ts";

@Directive({
  selector: "[field]",
  host: {
    "(blur)": "onBlur()",
    "(input)": "onUserChange()",
    "(change)": "onUserChange()",
  },
})
/**
 * Holds the form's node of the element it is on (`[field]="f.name"`), and keeps the node and the
 * element's host in step, when the host provides FIELD_HOST.
 */
export class FormField {
  /** The node of the form's tree that this element is. Bound from the template. */
  readonly field = input<FieldTree<unknown, unknown>>();

  private readonly effects = inject(Effects);
  // Only the element's own host: a host of an enclosing component is not this element's.
  private readonly host = inject(FIELD_HOST, { optional: true, self: true });

  constructor() {
    const host = this.host;
    if (host === null) {
      return;
    }
    this.effects.create(() => {
      host.setValue(this.field()()
        .value());
    });
    this.effects.create(({ isFirst }) => {
      const value = host.value();
      if (!isFirst) {
        fromUi(() => this.field()().value.set(value));
      }
    });
    this.mirror(host.setDisabled !== undefined, () => {
      host.setDisabled?.(this.field()()
        .disabled());
    });
    this.mirror(host.setTouched !== undefined, () => {
      host.setTouched?.(this.field()()
        .touched());
    });
    this.mirror(host.setPristine !== undefined, () => {
      host.setPristine?.(this.field()()
        .pristine());
    });
    this.mirror(host.setErrors !== undefined, () => {
      host.setErrors?.(this.field()()
        .errors());
    });
  }

  /**
   * Keeps one of the host's flags in step with the field: when the host has the setter, `set` runs
   * in an effect, so it runs again each time the flag it reads changes.
   *
   * @param has Whether the host has the setter. Checked once, when the element is made.
   * @param set Calls the host's setter with the field's current flag.
   */
  private mirror(has: boolean, set: () => void): void {
    if (has) {
      this.effects.create(() => {
        set();
      });
    }
  }

  /** The user left the element: its node is touched. */
  onBlur(): void {
    fromUi(() => markTouched(this.field()));
  }

  /**
   * The user changed the element: its node is changed. An `input` or `change` event comes from the
   * user only, so a value the app sets (or a conversion the host makes) does not mark the node.
   */
  onUserChange(): void {
    markChanged(this.field());
  }
}
