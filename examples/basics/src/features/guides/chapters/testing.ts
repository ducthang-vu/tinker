// Chapter 9 of the guides: testing. It starts with the simplest use, a test that renders a
// component and clicks it, then covers inputs and services given by the test, mocks that replace a
// child, fake resources and mutations that the test settles, and a directive in a host template.
// The samples are data, shown by CodeBlock. Each one was run as a test in this repository, where
// the test setup provides a DOM. The prose avoids the at sign before a keyword, since the template
// reads it as the start of a block.

import { Component } from "@tinker/core";
import { CodeBlock } from "../code-block.ts";

const GREETING = [
  "import { Component, input, signal } from \"@tinker/core\";",
  "",
  "@Component({",
  "  selector: \"tk-greeting\",",
  "  template: `<p i18n>Hello, {{ name() }}!</p><button (click)=\"greet()\">Greet</button><p i18n>{{ greeted() }}</p>`,",
  "})",
  "export class GreetingComponent {",
  "  readonly name = input<string>();",
  "  readonly greeted = signal(\"\");",
  "",
  "  greet(): void {",
  "    this.greeted.set(`Greeted ${this.name()}`);",
  "  }",
  "}",
].join("\n");

const GREETING_TEST = [
  "import { expect, test } from \"vitest\";",
  "import { TestBed } from \"@tinker/testing\";",
  "import { GreetingComponent } from \"./greeting.ts\";",
  "",
  "test(\"greets the name it is given\", () => {",
  "  const fixture = TestBed.inputs({ name: \"Ada\" }).component(GreetingComponent).build();",
  "  expect(fixture.root.text()).toContain(\"Hello, Ada!\");",
  "  fixture.root.query(\"button\").dispatchEvent(\"click\");",
  "  expect(fixture.root.text()).toContain(\"Greeted Ada\");",
  "  fixture.destroy();",
  "});",
].join("\n");

const SERVICE_TEST = [
  "import { expect, test } from \"vitest\";",
  "import { provide } from \"@tinker/core\";",
  "import { TestBed } from \"@tinker/testing\";",
  "import { API_URL } from \"../config.ts\";",
  "import { StatusComponent } from \"./status.ts\";",
  "",
  "test(\"shows the address the test gives\", () => {",
  "  const fixture = TestBed",
  "    .providers(provide(API_URL, { useValue: \"https://test.example\" }))",
  "    .component(StatusComponent)",
  "    .build();",
  "  expect(fixture.root.text()).toContain(\"https://test.example\");",
  "  fixture.destroy();",
  "});",
].join("\n");

const MOCK = [
  "import { expect, test, vi } from \"vitest\";",
  "import { MockComponentBuilder, TestBed } from \"@tinker/testing\";",
  "",
  "// Panel holds Gauge as a child. In the test, Gauge is replaced by a mock whose show is a spy.",
  "test(\"the parent calls the child, and the call reaches the mock\", () => {",
  "  const show = vi.fn();",
  "  const mock = MockComponentBuilder.of(Gauge).methods({ show }).build();",
  "  const fixture = TestBed.override(Gauge, mock).component(Panel).build();",
  "  fixture.root.query(\"button\").dispatchEvent(\"click\");",
  "  expect(show).toHaveBeenCalledWith(3);",
  "  fixture.destroy();",
  "});",
].join("\n");

const FAKE_RESOURCE = [
  "import { expect, test } from \"vitest\";",
  "import { provide } from \"@tinker/core\";",
  "import { fakeResource, TestBed } from \"@tinker/testing\";",
  "import { USERS } from \"./users-token.ts\";",
  "import { UsersComponent } from \"./users.ts\";",
  "",
  "test(\"shows the users once the test settles the load\", async () => {",
  "  const users = fakeResource<readonly string[]>({ default: [], autoLoad: false });",
  "  const fixture = TestBed",
  "    .providers(provide(USERS, { useValue: users }))",
  "    .component(UsersComponent)",
  "    .build();",
  "  expect(fixture.root.text()).toContain(\"0 users\");",
  "  users.triggerAndResolve([\"Ada\", \"Ben\"]);",
  "  await fixture.whenStable();",
  "  expect(fixture.root.text()).toContain(\"2 users\");",
  "  fixture.destroy();",
  "});",
].join("\n");

const FAKE_MUTATION = [
  "import { expect, test } from \"vitest\";",
  "import { provide } from \"@tinker/core\";",
  "import { fakeMutation, TestBed } from \"@tinker/testing\";",
  "import { SAVE } from \"./save-token.ts\";",
  "import { SaverComponent } from \"./saver.ts\";",
  "",
  "test(\"a click starts a save, and the test decides what the server answered\", async () => {",
  "  const save = fakeMutation<string, string>();",
  "  const fixture = TestBed",
  "    .providers(provide(SAVE, { useValue: save }))",
  "    .component(SaverComponent)",
  "    .build();",
  "  fixture.root.query(\"button\").dispatchEvent(\"click\");",
  "  expect(save.calls).toEqual([\"x\"]);",
  "  save.resolve(\"x\");",
  "  await fixture.whenStable();",
  "  expect(fixture.root.text()).toContain(\"succeeded\");",
  "  fixture.destroy();",
  "});",
].join("\n");

const DIRECTIVE_TEST = [
  "import { expect, test } from \"vitest\";",
  "import { ComponentBuilder, TestBed } from \"@tinker/testing\";",
  "import { Highlight } from \"../highlight/highlight.ts\";",
  "",
  "test(\"hovering the paragraph highlights it\", () => {",
  "  // The directive goes in a small host component, whose template is the test's.",
  "  const Host = ComponentBuilder.template(\"<p highlight>x</p>\").directives(Highlight).build();",
  "  const fixture = TestBed.component(Host).build();",
  "  fixture.root.query(\"p\").dispatchEvent(\"mouseenter\");",
  "  expect(fixture.root.query(\"p\").element.classList.contains(\"highlighted\")).toBe(true);",
  "  fixture.destroy();",
  "});",
].join("\n");

const MOCK_SOURCE = [
  "import { Component, query } from \"@tinker/core\";",
  "",
  "@Component({",
  "  selector: \"tk-gauge\",",
  "  template: `<p i18n>gauge</p>`,",
  "})",
  "export class Gauge {",
  "  show(level: number): void {",
  "    // draws the level",
  "  }",
  "}",
  "",
  "@Component({",
  "  selector: \"tk-panel\",",
  "  template: `<tk-gauge></tk-gauge><button (click)=\"report()\">Report</button>`,",
  "  imports: [Gauge],",
  "})",
  "export class Panel {",
  "  readonly gauge = query.required(Gauge);",
  "",
  "  report(): void {",
  "    this.gauge().show(3);",
  "  }",
  "}",
].join("\n");

const USERS_SOURCE = [
  "import { Component, inject, InjectionToken, type Resource } from \"@tinker/core\";",
  "",
  "export const USERS = new InjectionToken<Resource<readonly string[]>>(\"USERS\");",
  "",
  "@Component({",
  "  selector: \"tk-users\",",
  "  template: `",
  "    @match users.state() { @case \"loading\" { <p i18n>Loading</p> } @default { <p i18n>{{ users.value().length }} users</p> } }",
  "  `,",
  "})",
  "export class UsersComponent {",
  "  readonly users = inject(USERS);",
  "}",
].join("\n");

const SAVE_SOURCE = [
  "import { Component, inject, InjectionToken } from \"@tinker/core\";",
  "import type { Mutation } from \"@tinker/core\";",
  "",
  "export const SAVE = new InjectionToken<Mutation<string, string>>(\"SAVE\");",
  "",
  "@Component({",
  "  selector: \"tk-saver\",",
  "  template: `<button (click)=\"save.mutate('x')\">Save</button><p i18n>{{ save.outcome() }}</p>`,",
  "})",
  "export class SaverComponent {",
  "  readonly save = inject(SAVE);",
  "}",
].join("\n");

@Component({
  selector: "tk-testing",
  template: `
    <article class="chapter">
      <p class="eyebrow" i18n>Guides · Chapter 9</p>
      <h1 i18n>Testing</h1>
      <p class="lede" i18n>
        A test renders a component the way the app does, then reads the page and clicks it. Tests
        are plain functions that use the TestBed from the testing package. The first section is the
        simplest use: a test that renders a greeting and clicks its button.
      </p>

      <h2 i18n>The simplest use</h2>
      <p i18n>
        <code>TestBed.component</code> renders a component and returns a fixture. The fixture's
        <code>root</code> reads the page: its text, and its elements. An input is set before the
        component is rendered, with <code>inputs</code>. An event is dispatched on an element, which
        runs the change detection afterwards, so the page shows the result:
      </p>
      <tk-code-block [code]="greeting"></tk-code-block>
      <tk-code-block [code]="greetingTest"></tk-code-block>
      <p i18n>
        The test destroys its fixture at the end. The example app's tests do the same, so a fixture
        does not outlive its test.
      </p>
      <p class="note" i18n>
        A test needs a DOM to render into. This repository's test setup provides one, and the
        example app's tests are examples of tests written this way.
      </p>

      <h2 i18n>Services and tokens</h2>
      <p i18n>
        A test can replace a service or a configuration value, with <code>providers</code>, before
        the component is built. The component reads the value the test gives:
      </p>
      <tk-code-block [code]="serviceTest"></tk-code-block>

      <h2 i18n>Mocks</h2>
      <p i18n>
        A mock replaces a child component for one test. It keeps the child's selector, and it renders
        nothing. Its methods are given with <code>methods</code>, and a spy can be one of them, so the
        test can check the calls the parent makes. <code>TestBed.override</code> puts the mock in
        place of the child:
      </p>
      <tk-code-block [code]="mockSource"></tk-code-block>
      <tk-code-block [code]="mockTest"></tk-code-block>
      <p i18n>
        A mock lists its methods and inputs by hand, so a name that the real class does not have
        is refused. A mock does not copy the child's providers, imports or host bindings.
      </p>

      <h2 i18n>Fake resources</h2>
      <p i18n>
        <code>fakeResource</code> is a real resource that the test drives. Its loader does not load
        anything. The test settles the load with <code>resolve</code>, <code>fail</code>, or
        <code>triggerAndResolve</code>, and the component shows the state that results:
      </p>
      <tk-code-block [code]="usersSource"></tk-code-block>
      <tk-code-block [code]="fakeResourceTest"></tk-code-block>

      <h2 i18n>Fake mutations</h2>
      <p i18n>
        <code>fakeMutation</code> works the same way for writes. The test sees each call's input in
        <code>calls</code>, and decides what the server answered, with <code>resolve</code> or
        <code>fail</code>. A success updates the resource the mutation names, as it does in the app:
      </p>
      <tk-code-block [code]="saveSource"></tk-code-block>
      <tk-code-block [code]="fakeMutationTest"></tk-code-block>

      <h2 i18n>Directives</h2>
      <p i18n>
        A directive is tested inside a host component whose template is written in the test. The
        builder takes the directive, and the test renders the host:
      </p>
      <tk-code-block [code]="directiveTest"></tk-code-block>

      <h2 i18n>Waiting and timers</h2>
      <p i18n>
        <code>whenStable</code> waits until the writes the test has made are rendered, so the test
        can check the page after a fake load or write. A timer's write is not waited for: the test
        must advance the timer itself, or test the write without the timer.
      </p>
    </article>
  `,
  imports: [CodeBlock],
})
export class Testing {
  readonly greeting = GREETING;
  readonly greetingTest = GREETING_TEST;
  readonly serviceTest = SERVICE_TEST;
  readonly mockSource = MOCK_SOURCE;
  readonly mockTest = MOCK;
  readonly usersSource = USERS_SOURCE;
  readonly saveSource = SAVE_SOURCE;
  readonly fakeResourceTest = FAKE_RESOURCE;
  readonly fakeMutationTest = FAKE_MUTATION;
  readonly directiveTest = DIRECTIVE_TEST;
}
