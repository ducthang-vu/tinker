// Messages that depend on a count or a choice: an ICU plural and an ICU select, written in the
// marked text. Each locale's build picks the case its language needs (Italian has `one` and
// `other`, other languages more), so the wording of each page follows its own grammar.

import { Component, signal } from "@tinker/core";

@Component({
  selector: "tk-plurals",
  template: `
    <h2 i18n="@@demo.plurals.title">Plurals</h2>
    <p i18n="@@demo.plurals.items">{items(), plural, =0 {Nothing in the basket} one {# item in the basket} other {# items in the basket}}</p>
    <p i18n="@@demo.plurals.pet">{pet(), select, cat {The cat is asleep} other {The dog is awake}}</p>
    <button (click)="add(1)" i18n="@@demo.plurals.add">Add item</button>
    <button (click)="add(-1)" i18n="@@demo.plurals.remove">Remove item</button>
    <button (click)="switchPet()" i18n="@@demo.plurals.switch">Switch pet</button>
  `,
})
export class Plurals {
  readonly items = signal(0);
  readonly pet = signal<"cat" | "dog">("cat");

  /** Adds `amount` to the basket, never below zero. */
  add(amount: number): void {
    this.items.update((count) => Math.max(0, count + amount));
  }

  switchPet(): void {
    this.pet.update((pet) => (pet === "cat" ? "dog" : "cat"));
  }
}
