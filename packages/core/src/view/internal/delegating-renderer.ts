// A Renderer that hands every call to another one: the base of the renderers that change a few of
// the calls (the server's marks, the browser's hydration).

import type { Renderer } from "./renderer.ts";

export class DelegatingRenderer implements Renderer {
  /** @param inner The renderer every call goes to. */
  constructor(protected readonly inner: Renderer) {}

  createElement(name: string): Element {
    return this.inner.createElement(name);
  }

  addStyleSheet(id: string, css: string): void {
    this.inner.addStyleSheet(id, css);
  }

  removeStyleSheet(id: string): void {
    this.inner.removeStyleSheet(id);
  }

  createText(value: string): Text {
    return this.inner.createText(value);
  }

  createComment(value: string): Comment {
    return this.inner.createComment(value);
  }

  appendChild(parent: Node, child: Node): void {
    this.inner.appendChild(parent, child);
  }

  insertBefore(parent: Node, child: Node, reference: Node | null): void {
    this.inner.insertBefore(parent, child, reference);
  }

  removeChild(parent: Node, child: Node): void {
    this.inner.removeChild(parent, child);
  }

  setText(node: Text, value: string): void {
    this.inner.setText(node, value);
  }

  setAttribute(element: Element, name: string, value: string): void {
    this.inner.setAttribute(element, name, value);
  }

  removeAttribute(element: Element, name: string): void {
    this.inner.removeAttribute(element, name);
  }

  setProperty(element: Element, name: string, value: unknown): void {
    this.inner.setProperty(element, name, value);
  }

  propertyNameOf(element: Element, name: string): string | undefined {
    return this.inner.propertyNameOf(element, name);
  }

  addClass(element: Element, name: string): void {
    this.inner.addClass(element, name);
  }

  removeClass(element: Element, name: string): void {
    this.inner.removeClass(element, name);
  }

  setStyle(element: HTMLElement, property: string, value: string): void {
    this.inner.setStyle(element, property, value);
  }

  removeStyle(element: HTMLElement, property: string): void {
    this.inner.removeStyle(element, property);
  }

  listen(target: EventTarget, event: string, handler: (event: Event) => void): () => void {
    return this.inner.listen(target, event, handler);
  }
}
