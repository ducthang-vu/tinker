// Chapter 6 of the guides: signals and resources. It starts with the simplest use, a counter that
// a computed value and the template read, then covers writing signals, equality, effects, loading
// data with a resource (its states, its inputs, skipping a load, lazy loads, and writing a value),
// and mutations. The samples are data, shown by CodeBlock, and each one was run in a generated app
// against static files. The prose avoids the at sign before a keyword, since the template reads
// it as the start of a block.

import { Component } from "@tinker/core";
import { CodeBlock } from "../code-block.ts";

const COUNTER = [
  "import { Component, computed, signal } from \"@tinker/core\";",
  "",
  "@Component({",
  "  selector: \"app-counter\",",
  "  template: `",
  "    <p i18n>{{ count() }} ({{ parity() }})</p>",
  "    <button (click)=\"increment()\">Add one</button>",
  "  `,",
  "})",
  "export class CounterComponent {",
  "  readonly count = signal(0);",
  "  readonly parity = computed(() => (this.count() % 2 === 0 ? \"even\" : \"odd\"));",
  "",
  "  increment(): void {",
  "    this.count.update((count) => count + 1);",
  "  }",
  "}",
].join("\n");

const WRITES = [
  "const level = signal(0);",
  "",
  "level.set(5);                        // a new value",
  "level.update((n) => n + 1);          // a new value from the current one",
  "const readOnly = level.asReadonly(); // a view that cannot be written",
].join("\n");

const EQUALITY = [
  "// The second argument says when two values are the same: here, when they round alike.",
  "const level = signal(0, (a, b) => Math.round(a) === Math.round(b));",
  "",
  "level.set(0.4); // the same as 0, so nothing changes",
  "level.set(2);   // different, so everything that reads level is told",
].join("\n");

const LIST_UPDATE = [
  "// A list is a value: change it by giving a new one.",
  "this.items.update((items) => [...items, item]); // yes: a new array",
  "this.items().push(item);                        // no: the signal does not know",
].join("\n");

const EFFECT = [
  "import { Component, computed, Effect, type EffectContext, signal } from \"@tinker/core\";",
  "",
  "@Component({ selector: \"app-counter\", template: \"<p>{{ count() }}</p>\" })",
  "export class CounterComponent {",
  "  readonly count = signal(0);",
  "",
  "  // Runs once, then again each time the signal it reads changes.",
  "  @Effect() logCount({ onCleanup }: EffectContext): void {",
  "    const value = this.count();",
  "    console.info(\"effect saw\", value);",
  "    onCleanup(() => console.info(\"cleanup for\", value));",
  "  }",
  "}",
].join("\n");

const SIMPLE_RESOURCE = [
  "import { Component, resource } from \"@tinker/core\";",
  "",
  "interface Todo {",
  "  readonly id: number;",
  "  readonly title: string;",
  "}",
  "",
  "@Component({",
  "  selector: \"app-todos\",",
  "  template: `",
  "    @match todos.state() {",
  "      @case \"loading\" { <p i18n>Loading the todos</p> }",
  "      @case \"failed\" { <p i18n>The todos could not be loaded</p> }",
  "      @default {",
  "        <ul>",
  "          @map todos.value(); let todo; track todo.id { <li i18n>{{ todo.title }}</li> }",
  "        </ul>",
  "      }",
  "    }",
  "    <button (click)=\"todos.reload()\">Reload</button>",
  "  `,",
  "})",
  "export class TodosComponent {",
  "  readonly todos = resource<readonly Todo[]>(",
  "    (abortSignal) => fetch(\"/todos.json\", { signal: abortSignal }).then((r) => r.json()),",
  "    { default: [] },",
  "  );",
  "}",
].join("\n");

const TRIGGER_RESOURCE = [
  "import { Component, resource, signal } from \"@tinker/core\";",
  "",
  "@Component({",
  "  selector: \"app-todo\",",
  "  template: `",
  "    <p i18n>{{ todo.value().title }} ({{ todo.state() }})</p>",
  "    <button (click)=\"id.set(2)\">Second</button>",
  "  `,",
  "})",
  "export class TodoComponent {",
  "  readonly id = signal(1);",
  "",
  "  // The first function reads the signals: its params say what to load.",
  "  readonly todo = resource<Todo, Error, { readonly id: number }>(",
  "    () => ({ params: { id: this.id() } }),",
  "    ({ params, abortSignal }) =>",
  "      fetch(`/todo/${params.id}.json`, { signal: abortSignal }).then((r) => r.json()),",
  "    { default: { id: 0, title: \"none yet\" } },",
  "  );",
  "}",
].join("\n");

const SKIP_RESOURCE = [
  "// The loader returns undefined when there is nothing to load yet: the value is kept.",
  "readonly todo = resource<Todo>(",
  "  (abortSignal) => {",
  "    const id = this.pick();",
  "    return id === undefined",
  "      ? undefined",
  "      : fetch(`/todo/${id}.json`, { signal: abortSignal }).then((r) => r.json());",
  "  },",
  "  { default: { id: 0, title: \"nothing picked\" } },",
  ");",
].join("\n");

const LAZY_RESOURCE = [
  "// lazy: true starts in the idle state, and loads only when reload() is called.",
  "readonly items = resource<readonly string[]>(",
  "  () => Promise.resolve([\"a\", \"b\", \"c\"]),",
  "  { default: [], lazy: true },",
  ");",
].join("\n");

const WRITE_RESOURCE = [
  "// set() gives the resource a value by hand: its state becomes written.",
  "this.todos.set([{ id: 9, title: \"Set by hand\" }]);",
].join("\n");

const MUTATION = [
  "import { Component, mutation, resource } from \"@tinker/core\";",
  "",
  "readonly todos = resource<readonly Todo[]>(/* the todos resource from above */);",
  "",
  "// The mutator makes the write; onSuccess says how the list changes from its result.",
  "readonly save = mutation(",
  // A real mutator sends the write to the server. This one answers at once, as a stand-in.
  "  (title: string) => Promise.resolve({ id: 3, title }),",
  "  {",
  "    resource: this.todos,",
  "    onSuccess: (current, created: Todo) => [...current, created],",
  "  },",
  ");",
  "",
  "// in the template: <button (click)=\"save.mutate('New todo')\">Save</button>",
].join("\n");

const SHOW_STATE = [
  "<p>State: {{ todos.state() }}, sourced: {{ todos.sourced() }}</p>",
  "<p>Save: {{ save.outcome() }}, pending {{ save.pending() }}</p>",
].join("\n");

@Component({
  selector: "tk-signals-and-resources",
  template: `
    <article class="chapter">
      <p class="eyebrow" i18n>Guides · Chapter 6</p>
      <h1 i18n>Signals and resources</h1>
      <p class="lede" i18n>
        A signal is a value that tells the page when it changes. A resource is a value loaded from
        somewhere, with its state and its error. Both are read the same way, by calling them. The
        first section is the simplest use: a counter that the template reads.
      </p>

      <h2 i18n>The simplest use</h2>
      <p i18n>
        A signal holds a value. A computed value is derived from signals and updates when they
        change. The template reads either by calling it, and the page updates when the value
        changes. A method changes a signal with <code>update</code>, which gives the current value
        to a function and takes its result:
      </p>
      <tk-code-block [code]="counter"></tk-code-block>

      <h2 i18n>Writing a signal</h2>
      <p i18n>
        <code>set</code> gives a new value, and <code>update</code> gives one computed from the
        current value. A read-only view of a signal, from <code>asReadonly</code>, can be handed to
        code that must not write it:
      </p>
      <tk-code-block [code]="writes"></tk-code-block>
      <p i18n>
        A signal compares the new value with the current one. When they are equal, nothing happens,
        and nothing that reads the signal runs again. The comparison is the usual one unless the
        signal is given its own, as its second argument:
      </p>
      <tk-code-block [code]="equality"></tk-code-block>
      <p i18n>
        Lists and objects are values too. A change is a new array or object, given to the signal.
        Changing the array in place does not tell the signal anything, so the page does not update.
      </p>
      <tk-code-block [code]="listUpdate"></tk-code-block>

      <h2 i18n>Effects</h2>
      <p i18n>
        An effect is a method with the Effect decorator. It runs once, and again each time a signal
        it reads changes. Its context has <code>onCleanup</code>, a function that runs before the
        next run, and when the component is destroyed. Here the effect logs the count, and the
        cleanup logs the value it logged last:
      </p>
      <tk-code-block [code]="effect"></tk-code-block>

      <h2 i18n>Loading data with a resource</h2>
      <p i18n>
        A resource runs a loader and keeps its result as a value. Its state says what happened:
        idle, loading, fetched, failed, or written. Its <code>value</code> is the default until the
        first answer, and then the last answer that succeeded. Its <code>error</code> is the last
        failure. A failure does not throw: it changes the state, and the value stays. The loader
        takes an abort signal, which the resource uses to cancel a load that a newer one replaces.
        The simplest resource loads a list once, when it is made:
      </p>
      <tk-code-block [code]="simpleResource"></tk-code-block>
      <p i18n>
        The file <code>public/todos.json</code> is served as it is, so the list shows its two
        todos. The state goes from loading to fetched. Reload runs the loader again.
      </p>

      <h2 i18n>A load that depends on signals</h2>
      <p i18n>
        When the load depends on a signal, the first function given to the resource says what to
        load, as params. A change to the signal starts a new load, and the loader gets the params.
        Here changing the id loads the second todo:
      </p>
      <tk-code-block [code]="triggerResource"></tk-code-block>
      <p i18n>
        A load can also wait. When the function that gives the request returns undefined, nothing is
        loaded, the state is idle, and the value is kept. Here nothing is loaded until a todo is
        picked:
      </p>
      <tk-code-block [code]="skipResource"></tk-code-block>

      <h2 i18n>Lazy resources</h2>
      <p i18n>
        A resource with the lazy option starts idle, and loads only when reload is called. It is
        the right choice for data the page needs after a user action:
      </p>
      <tk-code-block [code]="lazyResource"></tk-code-block>

      <h2 i18n>Writing a resource by hand</h2>
      <p i18n>
        <code>set</code> gives a resource a value without loading it. Its state becomes written, and
        a load that is running is cancelled, so an older answer cannot replace the value:
      </p>
      <tk-code-block [code]="writeResource"></tk-code-block>

      <h2 i18n>Changing data with a mutation</h2>
      <p i18n>
        A mutation is a write to a server: a call that changes data, rather than one that reads it.
        Its mutator makes the request. Calling <code>mutate</code> starts one, and does not wait for
        it. When the write succeeds, the resource it names is updated from the result: here the
        created todo is added to the list. A failed write leaves the resource alone:
      </p>
      <tk-code-block [code]="mutation"></tk-code-block>
      <p i18n>
        The mutation's outcome says what the last call to finish did, and its pending count says how
        many calls are in flight. The template can show both:
      </p>
      <tk-code-block [code]="showState"></tk-code-block>

      <h2 i18n>Keeping the page in step</h2>
      <p i18n>
        Read a resource's state in the template with a match block, as the list above does, so the
        page shows loading, failure and the data in turn. A failed load keeps the data it had, so a
        failure that comes after a success does not empty the page.
      </p>
    </article>
  `,
  imports: [CodeBlock],
})
export class SignalsAndResources {
  readonly counter = COUNTER;
  readonly writes = WRITES;
  readonly equality = EQUALITY;
  readonly listUpdate = LIST_UPDATE;
  readonly effect = EFFECT;
  readonly simpleResource = SIMPLE_RESOURCE;
  readonly triggerResource = TRIGGER_RESOURCE;
  readonly skipResource = SKIP_RESOURCE;
  readonly lazyResource = LAZY_RESOURCE;
  readonly writeResource = WRITE_RESOURCE;
  readonly mutation = MUTATION;
  readonly showState = SHOW_STATE;
}
