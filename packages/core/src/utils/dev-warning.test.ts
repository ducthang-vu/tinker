import { afterEach, describe, expect, test, vi } from "vitest";
import { devWarning, setDevWarningSink } from "./dev-warning.ts";

describe("devWarning", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("goes to console.warn until a sink is set", () => {
    const warn = vi.spyOn(console, "warn")
      .mockImplementation(() => undefined);
    devWarning("first");
    expect(warn)
      .toHaveBeenCalledWith("first");
  });

  test("goes to the sink that is set, and to console.warn again once it is restored", () => {
    const warn = vi.spyOn(console, "warn")
      .mockImplementation(() => undefined);
    const seen: string[] = [];
    const restore = setDevWarningSink((message) => seen.push(message));
    devWarning("inside");
    restore();
    devWarning("outside");
    expect(seen)
      .toEqual(["inside"]);
    expect(warn)
      .toHaveBeenCalledWith("outside");
  });

  test("restoring a second time does not undo a sink set after the first restore", () => {
    const seen: string[] = [];
    const restore = setDevWarningSink(() => undefined);
    restore();
    const restoreLater = setDevWarningSink((message) => seen.push(message));
    restore();
    devWarning("still the later sink");
    restoreLater();
    expect(seen)
      .toEqual(["still the later sink"]);
  });
  test("removing an older sink first leaves the newer one in place, and the older sink is not revived", () => {
    const warn = vi.spyOn(console, "warn")
      .mockImplementation(() => undefined);
    const older: string[] = [];
    const newer: string[] = [];
    const restoreOlder = setDevWarningSink((message) => older.push(message));
    const restoreNewer = setDevWarningSink((message) => newer.push(message));
    restoreOlder();
    devWarning("newer is still set");
    restoreNewer();
    devWarning("nothing is set");
    expect(newer)
      .toEqual(["newer is still set"]);
    expect(older)
      .toEqual([]);
    expect(warn)
      .toHaveBeenCalledWith("nothing is set");
  });
});
