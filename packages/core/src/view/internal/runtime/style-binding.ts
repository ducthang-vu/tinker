// A style binding: one inline style property of one element, e.g.
// `[style.color]="item().color"` in a template, or
// `host: { "[style.opacity]": "opacity()" }` on a directive. An empty value
// (null, undefined, "" or false) removes the property. The view's watch
// calls `update()`; the DOM is written only when the value changed.

import { isTrusted, styleText } from "./sanitization.ts";
import type { Renderer } from "../renderer.ts";
import { evaluate } from "../template/evaluate.ts";
import type { Expression } from "../template/expression.ts";
import type { Scope } from "../template/scope.ts";
import { Some, None, isSome, getOrElse, map } from "@tinker/functional";

export class StyleBinding {
  private last = None.of<string | undefined>();

  /**
   * @param element The element whose style is set.
   * @param name The style property, in CSS spelling: `background-color`, or a
   *   custom property `--highlight`.
   * @param expression Gives its value.
   * @param context What the expression reads its names from.
   * @param renderer Sets and removes the property.
   */
  constructor(
    private readonly element: Element,
    readonly name: string,
    private readonly expression: Expression,
    private readonly context: Scope,
    private readonly renderer: Renderer,
  ) {}

  /** The precedence key: a template binding on the element replaces a host binding with it. */
  get key(): string {
    return `style:${this.name}`;
  }

  /** Evaluate the expression, and set or remove the property if that changed. */
  update(): void {
    // A value that loads a URL is not set: see styleText in sanitization.ts.
    const value = evaluate(this.expression, this.context);
    const text = styleText(value);
    if (getOrElse(map(this.last, (last) => last === text), false)) {
      return;
    }
    this.last = Some.of(text);
    // Style is only meaningful on elements with a style object (HTML and SVG
    // elements both have one, in this renderer's world; others are not supported).
    const element = this.element as HTMLElement;
    if (text === undefined) {
      this.renderer.removeStyle(element, this.name);
    } else {
      this.renderer.setStyle(element, this.name, text);
      if (isTrusted(value)) {
        this.context.checks?.warn(`style ${this.name} on <${element.localName}> holds a trusted value: its checks are bypassed`);
      }
    }
  }
}
