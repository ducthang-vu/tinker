// Chapter 11 of the guides: tasks, streams and emitters. It starts with the simplest use, a task
// that loads data later and can be cancelled. Then it covers chaining tasks, sharing values through
// an emitter, and switching to the newest request with switchMap. The samples are data, shown by
// CodeBlock, and each one was run in a generated app and checked in a browser. The prose avoids the
// at sign before a keyword, since the template reads it as the start of a block.

import { Component } from "@tinker/core";
import { CodeBlock } from "../code-block.ts";

const LOADER = [
  "import { Component, signal } from \"@tinker/core\";",
  "import { type Cancel, delay, flatMap, fromPromise, run } from \"@tinker/functional\";",
  "",
  "interface Todo {",
  "  readonly id: number;",
  "  readonly title: string;",
  "}",
  "",
  "@Component({",
  "  selector: \"app-loader\",",
  "  template: `",
  "    <p i18n>{{ status() }}</p>",
  "    <button (click)=\"load()\">Load</button>",
  "    <button (click)=\"cancel()\">Cancel</button>",
  "  `,",
  "})",
  "export class LoaderComponent {",
  "  readonly status = signal(\"idle\");",
  "  private stop: Cancel | undefined;",
  "",
  "  load(): void {",
  "    this.cancel();",
  "    this.status.set(\"loading\");",
  "    // run starts the task, and returns the function that cancels it.",
  "    this.stop = run(",
  "      flatMap(delay(400), () =>",
  "        flatMap(fromPromise((signal) => fetch(\"/todos.json\", { signal })), (response) =>",
  "          fromPromise(() => response.json() as Promise<readonly Todo[]>),",
  "        ),",
  "      ),",
  "      {",
  "        next: (todos) => this.status.set(`${todos.length} todos`),",
  "        error: (failure) => this.status.set(`failed: ${failure.message}`),",
  "      },",
  "    );",
  "  }",
  "",
  "  cancel(): void {",
  "    if (this.stop !== undefined) {",
  "      this.stop();",
  "      this.stop = undefined;",
  "      this.status.set(\"cancelled\");",
  "    }",
  "  }",
  "}",
].join("\n");

const CHAIN = [
  "// Each step returns a task. flatMap runs the next task when the first one succeeds.",
  "const todos = flatMap(",
  "  fromPromise((signal) => fetch(\"/todos.json\", { signal })),",
  "  (response) => fromPromise(() => response.json() as Promise<readonly Todo[]>),",
  ");",
  "",
  "run(todos, {",
  "  next: (list) => this.todos.set(list),",
  "  error: (failure) => this.status.set(`failed: ${failure.message}`),",
  "});",
].join("\n");

const EMITTER = [
  "import { Injectable, signal } from \"@tinker/core\";",
  "import { Emitter, run, type Cancel } from \"@tinker/functional\";",
  "",
  "@Injectable({ providedIn: \"root\" })",
  "export class SelectionService {",
  "  // The owner of the values: only this service emits.",
  "  private readonly picked = Emitter.create<number>();",
  "  readonly current = signal<number | undefined>(undefined);",
  "",
  "  // Any part of the app that subscribes to the stream gets each value.",
  "  private readonly stop: Cancel = run(this.picked.stream, {",
  "    next: (id) => this.current.set(id),",
  "  });",
  "",
  "  pick(id: number): void {",
  "    this.picked.emit(id);",
  "  }",
  "",
  "  onDestroy(): void {",
  "    this.stop();",
  "  }",
  "}",
].join("\n");

const SWITCH = [
  "import { Component, signal } from \"@tinker/core\";",
  "import {",
  "  delay,",
  "  Emitter,",
  "  flatMap,",
  "  match,",
  "  run,",
  "  Superseded,",
  "  succeed,",
  "  switchMap,",
  "} from \"@tinker/functional\";",
  "",
  "@Component({",
  "  selector: \"app-search\",",
  "  template: `",
  "    <p i18n>Last: {{ last() }}</p>",
  "    <p i18n>Superseded: {{ superseded() }}</p>",
  "  `,",
  "})",
  "export class SearchComponent {",
  "  private readonly queries = Emitter.create<string>();",
  "  readonly last = signal(\"none\");",
  "  readonly superseded = signal(0);",
  "",
  "  // Each new query cancels the search still running for the previous one.",
  "  private readonly stop = run(",
  "    switchMap(this.queries.stream, (query) =>",
  "      flatMap(delay(300), () => succeed(`results for ${query}`)),",
  "    ),",
  "    {",
  "      next: (item) =>",
  "        match(item.outcome, {",
  "          Right: (text) => this.last.set(text),",
  "          Left: (why) => {",
  "            if (why instanceof Superseded) {",
  "              this.superseded.update((count) => count + 1);",
  "            }",
  "          },",
  "        }),",
  "    },",
  "  );",
  "",
  "  type(query: string): void {",
  "    this.queries.emit(query);",
  "  }",
  "}",
].join("\n");

@Component({
  selector: "tk-tasks-and-streams",
  template: `
    <article class="chapter">
      <p class="eyebrow" i18n>Guides · Chapter 11</p>
      <h1 i18n>Tasks, streams and emitters</h1>
      <p class="lede" i18n>
        A task is a value that arrives later: it succeeds once, or fails, and it can be cancelled
        before it finishes. A stream delivers many values over time. An emitter is the owner of a
        stream: it emits values, and hands out the stream to be subscribed to. The first section is
        the simplest use: a task that loads data, which the user can cancel.
      </p>

      <h2 i18n>The simplest use</h2>
      <p i18n>
        A task does nothing until it is run. <code>run</code> starts it, and gives the handlers for
        the success and the failure. It returns a function that cancels the task, which stops a request
        still in flight. Here a Load button starts the task, and a Cancel button stops it:
      </p>
      <tk-code-block [code]="loader"></tk-code-block>
      <p i18n>
        A task that has not finished when it is cancelled reports nothing, so the page keeps the
        status the cancel set. A load that finished before the cancel shows its result.
      </p>

      <h2 i18n>Chaining tasks</h2>
      <p i18n>
        <code>flatMap</code> runs the next task when the first one succeeds, and a failure stops the
        chain. Each step returns a task, so a request and the reading of its body read as one
        sequence:
      </p>
      <tk-code-block [code]="chain"></tk-code-block>

      <h2 i18n>Sharing values with an emitter</h2>
      <p i18n>
        An emitter is the owner's side of a stream. The owner calls <code>emit</code>, and hands out
        only the <code>stream</code>, so nothing else can emit into it. A service can own an emitter, and
        keep the latest value in a signal, so every component that reads the signal sees the value:
      </p>
      <tk-code-block [code]="emitter"></tk-code-block>
      <p i18n>
        The stream of the service is subscribed to once, when the service is made. The subscription is
        cancelled in the service's cleanup method, when its injector is destroyed.
      </p>

      <h2 i18n>Switching to the newest request</h2>
      <p i18n>
        <code>switchMap</code> runs a task for each value of a stream. When a new value arrives while
        a task is still running, the old task is cancelled. Each result says which value it belongs
        to, and whether it was superseded, so the component can count the requests it dropped:
      </p>
      <tk-code-block [code]="switch"></tk-code-block>
      <p i18n>
        Typing "a" and then "ab" quickly gives one result, for "ab": the search for "a" is superseded
        before it finishes. This is the pattern for a search box, where only the latest query counts.
      </p>

    </article>
  `,
  imports: [CodeBlock],
})
export class TasksAndStreams {
  readonly loader = LOADER;
  readonly chain = CHAIN;
  readonly emitter = EMITTER;
  readonly switch = SWITCH;
}
