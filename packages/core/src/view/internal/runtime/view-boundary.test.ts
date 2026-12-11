import { describe, expect, test, vi } from "vitest";
import { signal } from "../../../signals/index.ts";
import { Component } from "../authoring/decorators.ts";
import { Engine } from "../engine.ts";
import { guard, ViewBoundary } from "./view-boundary.ts";

describe("guard", () => {
  test("without a boundary, an update's error is thrown", () => {
    expect(() => guard({}, () => {
      throw new Error("boom");
    }))
      .toThrow("boom");
  });

  test("with a boundary, an update's error is reported, and the next update runs", () => {
    const report = vi.fn<(error: Error) => void>();
    const node = { boundary: new ViewBoundary(report) };
    guard(node, () => {
      throw new Error("boom");
    });
    const runs: string[] = [];
    guard(node, () => runs.push("again"));
    expect(report.mock.calls.map(([error]) => error.message))
      .toEqual(["boom"]);
    expect(runs)
      .toEqual(["again"]);
  });

  test("a thrown value that is not an Error is reported as one", () => {
    const report = vi.fn<(error: Error) => void>();
    guard({ boundary: new ViewBoundary(report) }, () => {
      throw "plain";
    });
    expect(report.mock.calls[0]?.[0])
      .toBeInstanceOf(Error);
  });
});

describe("a component whose update throws", () => {
  const count = signal(1);
  const fail = signal(false);

  @Component({ selector: "tk-broken", template: "<p>{{ value() }}</p>" })
  class Broken {
    value(): number {
      if (fail()) {
        throw new Error("boom");
      }
      return count();
    }
  }

  @Component({ selector: "tk-block", template: "@if (count() > 0) { <b>{{ value() }}</b> }" })
  class Block {
    readonly count = count;
    value(): number {
      if (fail()) {
        throw new Error("block boom");
      }
      return count();
    }
  }

  @Component({ selector: "tk-fine", template: "<i>{{ count() }}</i>" })
  class Fine {
    readonly count = count;
  }

  @Component({
    selector: "tk-page",
    template: "<tk-broken></tk-broken><tk-block></tk-block><tk-fine></tk-fine>",
    imports: [Broken, Block, Fine],
  })
  class Page {}

  test("is reported alone: it keeps what it rendered, and the rest of the page updates", () => {
    count.set(1);
    fail.set(false);
    const host = document.createElement("section");
    const engine = Engine.create();
    engine.bootstrap(Page, host);
    engine.flush();
    const errors = vi.spyOn(console, "error")
      .mockImplementation(() => undefined);

    fail.set(true);
    count.set(2);
    engine.flush();

    expect(errors.mock.calls.map(([message]) => String(message)))
      .toEqual([
        "Broken failed to update, so it keeps what it last rendered: boom",
        "Block failed to update, so it keeps what it last rendered: block boom",
      ]);
    expect(host.querySelector("p")?.textContent)
      .toBe("1");
    expect(host.querySelector("b")?.textContent)
      .toBe("1");
    expect(host.querySelector("i")?.textContent)
      .toBe("2");

    // Once its signals no longer throw, it renders again.
    fail.set(false);
    engine.flush();
    expect(host.querySelector("p")?.textContent)
      .toBe("2");
    expect(host.querySelector("b")?.textContent)
      .toBe("2");
    errors.mockRestore();
    engine.destroy();
  });
});
