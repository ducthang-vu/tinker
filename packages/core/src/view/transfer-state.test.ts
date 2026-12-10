import { describe, expect, test, vi } from "vitest";
import { None, Some } from "@tinker/functional";
import { clearWhenSettled, TRANSFER_STATE_ID, TransferState } from "./transfer-state.ts";

/** A page holding `text` as the transfer script, or no script when it is undefined. */
function pageWith(text: string | undefined): Document {
  const page = document.implementation.createHTMLDocument("");
  if (text !== undefined) {
    const script = page.createElement("script");
    script.id = TRANSFER_STATE_ID;
    script.textContent = text;
    page.body.append(script);
  }
  return page;
}

describe("TransferState", () => {
  test("a recording store keeps what is set, and gives None for a key it lacks", () => {
    const state = TransferState.recording();
    state.set("GET /todos", [{ id: 1 }]);
    expect(state.get("GET /todos"))
      .toEqual(Some.of([{ id: 1 }]));
    expect(state.get("GET /users"))
      .toEqual(None.of());
    expect(state.empty())
      .toBe(false);
  });

  test("a store that does not record ignores set", () => {
    const state = new TransferState();
    state.set("GET /todos", []);
    expect(state.empty())
      .toBe(true);
  });

  test("a value that is undefined is still set", () => {
    const state = TransferState.recording();
    state.set("GET /empty", undefined);
    expect(state.get("GET /empty"))
      .toEqual(Some.of(undefined));
  });

  test("clear removes every value", () => {
    const state = TransferState.recording();
    state.set("a", 1);
    state.clear();
    expect(state.empty())
      .toBe(true);
  });

  test("the script text escapes what could end the script or start a tag", () => {
    const state = TransferState.recording();
    state.set("x", "</script><b>&\u2028\u2029");
    const text = state.toScriptText();
    expect(text)
      .not.toMatch(/[<>&\u2028\u2029]/);
    expect(text)
      .toContain("\\u003c/script\\u003e\\u003cb\\u003e\\u0026\\u2028\\u2029");
  });

  test("a page's store holds what the server wrote, escaped or not", () => {
    const server = TransferState.recording();
    server.set("GET /todos", [{ title: "</script>" }]);
    const browser = TransferState.fromPage(pageWith(server.toScriptText()));
    expect(browser.get("GET /todos"))
      .toEqual(Some.of([{ title: "</script>" }]));
    expect(browser.recording)
      .toBe(false);
  });

  test.each([
    ["no page", null],
    ["no script", pageWith(undefined)],
    ["a script that is not JSON", pageWith("{")],
    ["a script that is a JSON array", pageWith("[1]")],
    ["a script that is JSON null", pageWith("null")],
  ])("a page's store is empty with %s", (_name, page) => {
    expect(TransferState.fromPage(page)
      .empty())
      .toBe(true);
  });
});

describe("clearWhenSettled", () => {
  /** Pending tasks whose idleness the test sets, and a scheduler the test runs. */
  function setup() {
    let idle = true;
    const scheduled: (() => void)[] = [];
    const pending = { idle: () => idle, whenIdle: () => Promise.resolve() };
    const scheduler = { schedule: (run: () => void) => scheduled.push(run) };
    const state = TransferState.recording();
    state.set("a", 1);
    return {
      state,
      pending,
      scheduler,
      scheduled,
      setIdle: (value: boolean) => {
        idle = value;
      },
    };
  }

  test("clears the store at the tick after the app is idle", async () => {
    const { state, pending, scheduler, scheduled } = setup();
    clearWhenSettled(state, pending, scheduler);
    await vi.waitFor(() => expect(scheduled)
      .toHaveLength(1));
    expect(state.empty())
      .toBe(false);
    scheduled[0]?.();
    expect(state.empty())
      .toBe(true);
  });

  test("waits again when the render started more work", async () => {
    const { state, pending, scheduler, scheduled, setIdle } = setup();
    clearWhenSettled(state, pending, scheduler);
    await vi.waitFor(() => expect(scheduled)
      .toHaveLength(1));
    setIdle(false);
    scheduled[0]?.();
    expect(state.empty())
      .toBe(false);
    setIdle(true);
    await vi.waitFor(() => expect(scheduled)
      .toHaveLength(2));
    scheduled[1]?.();
    expect(state.empty())
      .toBe(true);
  });
});
