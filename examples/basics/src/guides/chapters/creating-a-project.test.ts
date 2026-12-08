import { describe, expect, test } from "vitest";
import { TestBed } from "@tinker/testing";
import { CreatingAProject } from "./creating-a-project.ts";

describe("the chapter on creating a project", () => {
  test("starts with the simplest use, tinker new with only a name", () => {
    const fixture = TestBed.component(CreatingAProject)
      .build();
    const blocks = fixture.root.queryAll("pre.code")
      .map((block) => block.element.textContent);
    expect(blocks[0])
      .toBe("tinker new shop");
    expect(blocks[1])
      .toBe("cd shop\nnpm install\nnpm run dev");
    fixture.destroy();
  });

  test("gives each option its own section and example", () => {
    const fixture = TestBed.component(CreatingAProject)
      .build();
    const headings = fixture.root.queryAll("h2")
      .map((heading) => heading.text());
    expect(headings)
      .toEqual([
        "The simplest use",
        "What it writes",
        "The options",
        "The name",
        "Where the app goes: --dir",
        "The selector prefix: --prefix",
        "The test runner: --test-runner",
        "Installing at once: --install",
        "Inside this repository",
        "Exit codes",
      ]);
    fixture.destroy();
  });

  test("shows the samples and the tags they name as written", () => {
    const fixture = TestBed.component(CreatingAProject)
      .build();
    const written = fixture.root.queryAll("pre.code")
      .map((block) => block.text());
    expect(written.some((text) => text.includes("tinker new My_Shop")))
      .toBe(true);
    expect(fixture.root.text())
      .toContain("<sh-root>");
    fixture.destroy();
  });
});
