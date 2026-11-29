// FormField: the directive that connects an element to one node of a form's tree. It holds the
// node in its `field` input, and nothing else yet: it does not read or write the node's value.
//
//   <input [field]="f.name">
//
// The node is a leaf when it stands for a field of the model (a string, a number, …), and not a
// record of further nodes: the form's tree is the source of truth, and this directive is the way
// it reaches the element.

import { Directive, input } from "@tinker/core";
import type { FieldTree } from "./form.ts";

@Directive({ selector: "[field]" })
/**
 * Holds the form's node of the element it is on: `[field]="f.name"`. It holds the node only; the
 * node's value and disabled state are not read or written yet.
 */
export class FormField {
  /** The node of the form's tree that this element is. Bound from the template. */
  readonly field = input<FieldTree<unknown, unknown>>();
}
