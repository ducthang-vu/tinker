import { describe, expect, test } from "vitest";
import { DoubleRenderCheck } from "./double-render-check.ts";

/** A check in development mode, and what it reported. */
function setup(enabled = true) {
  const reports: string[] = [];
  return { check: new DoubleRenderCheck(enabled, (message) => reports.push(message)), reports };
}

describe("DoubleRenderCheck", () => {
  test("a view rendered twice in a pass is reported, naming it", () => {
    const { check, reports } = setup();
    const node = {};
    check.startPass();
    check.viewRendered(node, "Parent");
    expect(reports)
      .toEqual([]);
    check.viewRendered(node, "Parent");
    expect(reports)
      .toHaveLength(1);
    expect(reports[0])
      .toMatch(/^Parent rendered twice in one tick: /);
  });

  test("different views rendering once each are not reported", () => {
    const { check, reports } = setup();
    check.startPass();
    check.viewRendered({}, "Row");
    check.viewRendered({}, "Row");
    expect(reports)
      .toEqual([]);
  });

  test("each name is reported once, however often it renders twice", () => {
    const { check, reports } = setup();
    const node = {};
    for (let pass = 0; pass < 3; pass++) {
      check.startPass();
      check.viewRendered(node, "Parent");
      check.viewRendered(node, "Parent");
      check.endTick();
    }
    expect(reports)
      .toHaveLength(1);
  });

  test("a new pass (the next tick, or the rounds after the render hooks) starts afresh", () => {
    const { check, reports } = setup();
    const node = {};
    check.startPass();
    check.viewRendered(node, "Measured");
    check.startPass();
    check.viewRendered(node, "Measured");
    check.endTick();
    check.startPass();
    check.viewRendered(node, "Measured");
    expect(reports)
      .toEqual([]);
  });

  test("renders outside a tick are not counted", () => {
    const { check, reports } = setup();
    const node = {};
    check.viewRendered(node, "First");
    check.startPass();
    check.viewRendered(node, "First");
    expect(reports)
      .toEqual([]);
  });

  test("outside development mode, nothing is reported", () => {
    const { check, reports } = setup(false);
    const node = {};
    check.startPass();
    check.viewRendered(node, "Parent");
    check.viewRendered(node, "Parent");
    expect(reports)
      .toEqual([]);
  });
});
