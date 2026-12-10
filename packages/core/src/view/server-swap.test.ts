import { describe, expect, test, vi } from "vitest";
import { hideServerRender, SERVER_RENDERED, whenSettled } from "./server-swap.ts";

describe("whenSettled", () => {
  /** Pending tasks whose idleness the test sets, and a scheduler the test runs. */
  function setup() {
    let idle = true;
    const scheduled: (() => void)[] = [];
    const pending = { idle: () => idle, whenIdle: () => Promise.resolve() };
    const scheduler = { schedule: (run: () => void) => scheduled.push(run) };
    const ran: string[] = [];
    whenSettled(pending, scheduler, () => ran.push("settled"));
    return {
      ran,
      scheduled,
      setIdle: (value: boolean) => {
        idle = value;
      },
    };
  }

  test("runs at the tick after the app is idle", async () => {
    const { ran, scheduled } = setup();
    await vi.waitFor(() => expect(scheduled)
      .toHaveLength(1));
    expect(ran)
      .toEqual([]);
    scheduled[0]?.();
    expect(ran)
      .toEqual(["settled"]);
  });

  test("waits again when the render started more work", async () => {
    const { ran, scheduled, setIdle } = setup();
    await vi.waitFor(() => expect(scheduled)
      .toHaveLength(1));
    setIdle(false);
    scheduled[0]?.();
    expect(ran)
      .toEqual([]);
    setIdle(true);
    await vi.waitFor(() => expect(scheduled)
      .toHaveLength(2));
    scheduled[1]?.();
    expect(ran)
      .toEqual(["settled"]);
  });
});

describe("hideServerRender", () => {
  /** A page whose body holds `host`, rendered on a server when `rendered` is true. */
  function pageWith(rendered: boolean) {
    const page = document.implementation.createHTMLDocument("");
    page.body.innerHTML = `<tk-app${rendered ? ` ${SERVER_RENDERED}` : ""} class="app"><p>server</p></tk-app>`;
    const host = page.querySelector("tk-app")!;
    return { page, host };
  }

  test("does nothing to a host that was not rendered on a server", () => {
    const { page, host } = pageWith(false);
    expect(hideServerRender(host))
      .toBeUndefined();
    expect(page.body.innerHTML)
      .toBe("<tk-app class=\"app\"><p>server</p></tk-app>");
  });

  test("shows a copy of the server's page, and empties and hides the host for the app", () => {
    const { page, host } = pageWith(true);
    hideServerRender(host);
    expect(page.body.innerHTML)
      .toBe("<tk-app class=\"app\"><p>server</p></tk-app><tk-app class=\"app\" hidden=\"\"></tk-app>");
  });

  test("the reveal shows the app and removes the copy, once", () => {
    const { page, host } = pageWith(true);
    const reveal = hideServerRender(host)!;
    host.innerHTML = "<p>app</p>";
    reveal();
    reveal();
    expect(page.body.innerHTML)
      .toBe("<tk-app class=\"app\"><p>app</p></tk-app>");
  });
});
