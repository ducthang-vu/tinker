import { describe, expect, test } from "vitest";
import { TestBed } from "@tinker/testing";
import { Plurals } from "./plurals.ts";
import { buttonNamed } from "../../../../../testing/testing-helpers.ts";

describe("Plurals", () => {
  test("starts with nothing in the basket, and the cat asleep", () => {
    const ref = TestBed.component(Plurals)
      .build();
    expect(ref.root.text())
      .toContain("Nothing in the basket");
    expect(ref.root.text())
      .toContain("The cat is asleep");
    ref.destroy();
  });

  test("the case follows the count: one item, then several", () => {
    const ref = TestBed.component(Plurals)
      .build();
    buttonNamed(ref.root, "Add item")
      .click();
    ref.detectChanges();
    expect(ref.root.text())
      .toContain("1 item in the basket");
    buttonNamed(ref.root, "Add item")
      .click();
    ref.detectChanges();
    expect(ref.root.text())
      .toContain("2 items in the basket");
    ref.destroy();
  });

  test("removing never goes below nothing", () => {
    const ref = TestBed.component(Plurals)
      .build();
    buttonNamed(ref.root, "Remove item")
      .click();
    ref.detectChanges();
    expect(ref.root.text())
      .toContain("Nothing in the basket");
    ref.destroy();
  });

  test("the select follows the pet", () => {
    const ref = TestBed.component(Plurals)
      .build();
    buttonNamed(ref.root, "Switch pet")
      .click();
    ref.detectChanges();
    expect(ref.root.text())
      .toContain("The dog is awake");
    ref.destroy();
  });
});
