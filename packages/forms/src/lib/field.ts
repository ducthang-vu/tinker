// FormField: the directive that connects an element to one node of a form's tree. It holds the
// node in its `field` input, and keeps it in step with the element's host (its FIELD_HOST):
//
// - the node's value goes into the host (`setValue`), and the host's value goes into the node,
//   which marks the node changed by the user;
// - the node's touched, pristine and disabled states go into the host, through their setters;
// - the user leaving the element marks the node touched.
//
//   <input [field]="f.name">
//
// The node is a leaf when it stands for a field of the model (a string, a number, …), and not a
// record of further nodes: the form's tree is the source of truth, and this directive is the way
// it reaches the element.

import { Directive, Effects, inject, input, untracked } from "@tinker/core";
import { type FieldTree, markChanged, markTouched } from "./form.ts";
import { FIELD_HOST } from "./field-host.ts";

@Directive({ selector: "[field]", host: { "(blur)": "onBlur()" } })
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
        const node = untracked(() => this.field()());
        if (!Object.is(value, untracked(() => node.value()))) {
          node.value.set(value);
          markChanged(this.field());
        }
      }
    });
    if (host.setDisabled !== undefined) {
      this.effects.create(() => {
        host.setDisabled?.(this.field()()
          .disabled());
      });
    }
    if (host.setTouched !== undefined) {
      this.effects.create(() => {
        host.setTouched?.(this.field()()
          .touched());
      });
    }
    if (host.setPristine !== undefined) {
      this.effects.create(() => {
        host.setPristine?.(this.field()()
          .pristine());
      });
    }
  }

  /** The user left the element: its node is touched. */
  onBlur(): void {
    markTouched(this.field());
  }
}
