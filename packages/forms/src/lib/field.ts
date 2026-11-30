// FormField: the directive that connects an element to one node of a form's tree. It holds the
// node in its `field` input, and nothing else yet: it does not read or write the node's value.
//
//   <input [field]="f.name">
//
// The node is a leaf when it stands for a field of the model (a string, a number, …), and not a
// record of further nodes: the form's tree is the source of truth, and this directive is the way
// it reaches the element.

import { Directive, Effects, inject, input } from "@tinker/core";
import type { FieldTree } from "./form.ts";
import { FIELD_HOST } from "./field-host.ts";

@Directive({ selector: "[field]" })
/**
 * Holds the form's node of the element it is on (`[field]="f.name"`), and keeps the node's value
 * and the host's value in step, when the element's host provides FIELD_HOST.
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
        this.field()().value.set(value);
      }
    });
    if (host.setDisabled !== undefined) {
      this.effects.create(() => {
        host.setDisabled?.(this.field()()
          .disabled());
      });
    }
  }
}
