import { describe, expect, test, vi } from "vitest";
import { devWarn, setDevWarningSink } from "./dev-warning.ts";

describe("development warnings without an injector", () => {
  test("go to console.warn until a sink is set", () => {
    const warn = vi.spyOn(console, "warn")
      .mockImplementation(() => undefined);
    devWarn("first");
    expect(warn)
      .toHaveBeenCalledWith("first");
    warn.mockRestore();
  });

  test("go to the sink that is set, and back to the previous one when it is restored", () => {
    const warn = vi.spyOn(console, "warn")
      .mockImplementation(() => undefined);
    const app = vi.fn();
    const restore = setDevWarningSink(app);
    devWarn("to the app");
    restore();
    devWarn("after");
    expect(app)
      .toHaveBeenCalledWith("to the app");
    expect(warn)
      .toHaveBeenCalledWith("after");
    warn.mockRestore();
  });

  test("restoring twice does nothing", () => {
    const warn = vi.spyOn(console, "warn")
      .mockImplementation(() => undefined);
    const restore = setDevWarningSink(vi.fn());
    restore();
    restore();
    devWarn("still console");
    expect(warn)
      .toHaveBeenCalledWith("still console");
    warn.mockRestore();
  });

  test("a restore does not undo a sink set after its own", () => {
    const warn = vi.spyOn(console, "warn")
      .mockImplementation(() => undefined);
    const first = vi.fn();
    const second = vi.fn();
    const restoreFirst = setDevWarningSink(first);
    setDevWarningSink(second);
    restoreFirst();
    devWarn("second is still set");
    expect(second)
      .toHaveBeenCalledWith("second is still set");
    expect(first)
      .not
      .toHaveBeenCalled();
    expect(warn)
      .not
      .toHaveBeenCalled();
  });
});
