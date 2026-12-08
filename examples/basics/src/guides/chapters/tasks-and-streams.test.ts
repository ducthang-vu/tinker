import { describe, expect, test } from "vitest";
import { TestBed } from "@tinker/testing";
import { TasksAndStreams } from "./tasks-and-streams.ts";

describe("the chapter on tasks, streams and emitters", () => {
  test("starts with the loader, which can be cancelled", () => {
    const fixture = TestBed.component(TasksAndStreams)
      .build();
    const blocks = fixture.root.queryAll("pre.code")
      .map((block) => block.element.textContent);
    expect(blocks[0])
      .toContain("export class LoaderComponent");
    expect(blocks[0])
      .toContain("this.stop();");
    fixture.destroy();
  });

  test("gives each part of tasks and streams its own section", () => {
    const fixture = TestBed.component(TasksAndStreams)
      .build();
    const headings = fixture.root.queryAll("h2")
      .map((heading) => heading.text());
    expect(headings)
      .toEqual([
        "The simplest use",
        "Chaining tasks",
        "Sharing values with an emitter",
        "Switching to the newest request",
      ]);
    fixture.destroy();
  });
});
