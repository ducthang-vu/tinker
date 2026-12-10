// Chapter 7 of the guides: sending HTTP requests. It starts with the simplest use, a resource that
// loads a list, then covers requests that depend on signals, failures, changing data with a
// mutation, interceptors, a service that sends with HttpClient, and testing. The samples are
// data, shown by CodeBlock, and each one was built and run in a generated app against static
// files. The prose avoids the at sign before a keyword, since the template reads it as the start
// of a block.

import { Component } from "@tinker/core";
import { CodeBlock } from "../code-block.ts";

const ADD_HTTP = [
  "// package.json, in the app's dependencies, next to @tinker/core:",
  "\"@tinker/http\": \"*\"",
  "",
  "// then, in the app's folder:",
  "npm install",
].join("\n");

const MAIN = [
  "// src/main.ts",
  "import { bootstrap } from \"@tinker/core\";",
  "import { HTTP_PROVIDERS } from \"@tinker/http\";",
  "import { App } from \"./app.ts\";",
  "",
  "bootstrap(App, { providers: HTTP_PROVIDERS });",
].join("\n");

const TODOS = [
  "import { Component } from \"@tinker/core\";",
  "import { httpResource } from \"@tinker/http\";",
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
  "  readonly todos = httpResource<readonly Todo[]>(\"/todos.json\", { default: [] });",
  "}",
].join("\n");

const STATIC_FILE = [
  "// public/todos.json: the file the app loads, served as it is",
  "[",
  "  { \"id\": 1, \"title\": \"Write the chapter\" },",
  "  { \"id\": 2, \"title\": \"Review it\" }",
  "]",
].join("\n");

const PARAM = [
  "import { Component, signal } from \"@tinker/core\";",
  "import { httpResource } from \"@tinker/http\";",
  "",
  "@Component({",
  "  selector: \"app-todo\",",
  "  template: `",
  "    <p i18n>{{ todo.value().title }} ({{ todo.state() }})</p>",
  "    <button (click)=\"id.set(2)\">Second</button>",
  "  `,",
  "})",
  "export class TodoComponent {",
  "  readonly id = signal<number | undefined>(1);",
  "",
  "  readonly todo = httpResource<{ readonly id: number; readonly title: string }>(",
  "    () => {",
  "      const current = this.id();",
  "      return current === undefined",
  "        ? undefined",
  "        : `/todo/${current}.json`;",
  "    },",
  "    { default: { id: 0, title: \"none yet\" } },",
  "  );",
  "}",
].join("\n");

const QUERY = [
  "import { Component, signal } from \"@tinker/core\";",
  "import { httpResource } from \"@tinker/http\";",
  "",
  "@Component({ selector: \"app-search\", template: `<p i18n>{{ found.value().length }} found</p>` })",
  "export class SearchComponent {",
  "  readonly term = signal(\"chapter\");",
  "",
  "  readonly found = httpResource<readonly Todo[]>(",
  "    () => ({ method: \"QUERY\", url: \"/todos/search\", body: { term: this.term() } }),",
  "    { default: [], headers: { accept: \"application/json\" } },",
  "  );",
  "}",
].join("\n");

const MUTATION = [
  "import { Component } from \"@tinker/core\";",
  "import { httpPost, httpResource } from \"@tinker/http\";",
  "",
  "readonly todos = httpResource<readonly Todo[]>(/* the todos resource from above */);",
  "",
  "readonly add = httpPost<{ title: string }, Todo, readonly Todo[]>(\"/todos.json\", {",
  "  resource: this.todos,",
  "  onSuccess: (current, made) => [...current, made],",
  "});",
  "",
  "// in the template: <button class=\"add\" (click)=\"add.mutate({ title: 'New todo' })\">Add</button>",
].join("\n");

const INTERCEPTOR = [
  "import { bootstrap, provide } from \"@tinker/core\";",
  "import { HTTP_INTERCEPTORS, HTTP_PROVIDERS, type HttpInterceptor } from \"@tinker/http\";",
  "import { App } from \"./app.ts\";",
  "",
  "const auth: HttpInterceptor = (request, next) =>",
  "  next(request.clone({ headers: { ...request.headers, authorization: \"Bearer demo-token\" } }));",
  "",
  "bootstrap(App, {",
  "  providers: [...HTTP_PROVIDERS, provide(HTTP_INTERCEPTORS, { useValue: auth })],",
  "});",
].join("\n");

const SERVICE = [
  "import { inject, Injectable } from \"@tinker/core\";",
  "import { Left, Right, type Either } from \"@tinker/functional\";",
  "import { HttpClient } from \"@tinker/http\";",
  "",
  "/** The body as a list of todos, or why it is not one. */",
  "const todoList = (body: unknown): Either<readonly Todo[], Error> =>",
  "  Array.isArray(body) && body.every((item) => typeof item?.title === \"string\")",
  "    ? Right.of(body)",
  "    : Left.of(new Error(\"expected a list of todos\"));",
  "",
  "@Injectable({ providedIn: \"root\" })",
  "export class TodoApi {",
  "  private readonly http = inject(HttpClient);",
  "",
  "  list(page: number) {",
  "    return this.http.get(\"/todos.json\", { params: { page }, parse: todoList });",
  "  }",
  "",
  "  add(title: string) {",
  "    return this.http.post(\"/todos.json\", { title }, { observe: \"response\" });",
  "  }",
  "}",
].join("\n");

const SERVICE_USE = [
  "import { inject, mutation, resource, signal } from \"@tinker/core\";",
  "",
  "export class TodosPage {",
  "  private readonly api = inject(TodoApi);",
  "  readonly page = signal(1);",
  "",
  "  // A loader that reads a signal sends again when the signal changes.",
  "  readonly todos = resource(() => this.api.list(this.page()), { default: [] });",
  "  readonly add = mutation((title: string) => this.api.add(title));",
  "}",
].join("\n");

const TEST = [
  "import { expect, test } from \"vitest\";",
  "import { TestBed } from \"@tinker/testing\";",
  "import { HttpTestingHarness, provideHttpTesting } from \"@tinker/http/testing\";",
  "",
  "test(\"shows the todos, and posts a new one\", async () => {",
  "  const fixture = TestBed.providers(...provideHttpTesting())",
  "    .component(TodosComponent)",
  "    .build();",
  "  const http = new HttpTestingHarness(fixture);",
  "",
  "  await http.respond(\"/todos.json\", [{ id: 1, title: \"Milk\" }]);",
  "  expect(fixture.root.text()).toContain(\"Milk\");",
  "",
  "  // the Add button of the mutation above",
  "  fixture.root.query(\"button.add\").dispatchEvent(\"click\");",
  "  await http.respond({ method: \"POST\", body: { title: \"New todo\" } }, { id: 2, title: \"New todo\" });",
  "  http.verify();",
  "});",
].join("\n");

const DEMO_TRANSPORT = [
  "// Demo only: a fake server that answers /todo/3.json with a 404, since a static server cannot.",
  "const demoTransport = (url: string, init: RequestInit): Promise<Response> =>",
  "  url.endsWith(\"/todo/3.json\")",
  "    ? Promise.resolve(new Response(\"not here\", { status: 404 }))",
  "    : globalThis.fetch(url, init);",
  "",
  "// The first provider of a token wins, so this transport replaces fetch.",
  "bootstrap(App, {",
  "  providers: [provide(HTTP_TRANSPORT, { useValue: demoTransport }), ...HTTP_PROVIDERS],",
  "});",
].join("\n");

@Component({
  selector: "tk-http-requests",
  template: `
    <article class="chapter">
      <p class="eyebrow" i18n>Guides · Chapter 7</p>
      <h1 i18n>Sending HTTP requests</h1>
      <p class="lede" i18n>
        A request is sent to a server and its answer is shown on the page. The package for it
        gives a resource: a value that loads from a request, with its state and its error. The
        first section is the simplest use, a list loaded when the app starts.
      </p>

      <h2 i18n>The simplest use</h2>
      <p i18n>
        The HTTP package is a package of its own. A generated app does not list it, so add it to
        the app's dependencies, and install again. In this repository, do this in the app inside
        <code>examples/</code>, as chapter 1 describes:
      </p>
      <tk-code-block [code]="addHttp"></tk-code-block>
      <p i18n>
        Give the package's default providers to the app when it starts. They send each request
        with the browser's fetch:
      </p>
      <tk-code-block [code]="main"></tk-code-block>
      <p i18n>
        A component makes a resource with <code>httpResource</code>. Its first argument is the URL,
        which it reads with a GET, and its options give the value to show before the first answer.
        The template shows the state of the resource, and the list of its value:
      </p>
      <tk-code-block [code]="todos"></tk-code-block>
      <p i18n>
        The file <code>public/todos.json</code> is served as it is, so the list shows its two todos.
        The state of the resource goes from loading to fetched, and reload sends the request again.
      </p>
      <tk-code-block [code]="staticFile"></tk-code-block>

      <h2 i18n>A request that depends on a signal</h2>
      <p i18n>
        The first argument can be a function that returns the URL. It reads signals, and when one
        of them changes, the request is sent again. Returning <code>undefined</code> sends nothing, and keeps the value the resource had. Here
        the id is a signal, and the second button changes it, so the page loads the second todo:
      </p>
      <tk-code-block [code]="param"></tk-code-block>

      <h2 i18n>Reading with a body: QUERY</h2>
      <p i18n>
        A resource is only for reading data, and its request must be idempotent. GET and QUERY
        are the usual verbs; another verb is the developer's call for a request that only reads,
        as a GraphQL POST, and a request that changes data is a mutation. A search whose criteria
        do not fit in the URL is a QUERY: the function returns a request, with the verb, the URL
        and the body, sent as JSON. A request can carry its own headers too, and the headers in
        the options are sent with every request. The demo's static server cannot answer a QUERY,
        so this one has no demo:
      </p>
      <tk-code-block [code]="query"></tk-code-block>

      <h2 i18n>Failures</h2>
      <p i18n>
        A status that is not 2xx is a failure. It is an HttpError, which holds the whole response,
        with its status, headers and body, and the request that failed; its message names both,
        such as GET /todo/3.json: HTTP 404. A network failure is an ordinary error. A failed resource
        has the state failed, and its value keeps the last answer that succeeded. The demo below
        answers one of the requests with a 404, the way a server would, so the page shows the failed
        state while the last todo stays on the screen.
      </p>
      <tk-code-block [code]="demoTransport"></tk-code-block>
      <p i18n>
        The same override is how a test runs without a server: the package's documentation shows a
        fake transport in its testing section.
      </p>

      <h2 i18n>Changing data with a mutation</h2>
      <p i18n>
        A write is a mutation, made with one function per verb: httpPost, httpPut, httpPatch and
        httpDelete. Its first argument is the URL, and its options name the resource the write
        changes. The result of the request is the answer of the server, and onSuccess says how the
        resource changes from it:
      </p>
      <tk-code-block [code]="mutation"></tk-code-block>
      <p i18n>
        The mutation's outcome says what the last call did, and its pending count says how many
        calls are in flight. A mutation that succeeds leaves the resource in the state written. A
        server would answer the POST with the todo it created, so onSuccess adds that todo to the
        list. The demo's static server answers with the whole list instead, so its new row is blank.
      </p>

      <h2 i18n>Interceptors</h2>
      <p i18n>
        An interceptor sees each request before it is sent, and each answer after it. A request
        never changes, so an interceptor that changes one passes a clone to the next step, as this
        one does to add a header to every request. The interceptors are given with the interceptor
        token, which takes several values:
      </p>
      <tk-code-block [code]="interceptor"></tk-code-block>

      <h2 i18n>A service: HttpClient</h2>
      <p i18n>
        Code that is not a resource or a mutation, such as a service that talks to an API, sends
        with <code>HttpClient</code>. It has one method per verb: get, delete, query, post, put
        and patch, and request for any other. The verbs that send a body take it after the URL.
        Each call gives a task: nothing is sent until it runs, and cancelling it stops the request.
      </p>
      <tk-code-block [code]="service"></tk-code-block>
      <p i18n>
        Without a check, the body is taken as the type the code names, and the server is trusted.
        The parse option checks it: it gets the body, and returns Right with the value, or Left
        with why the body is wrong, which makes the call fail. The value's type comes from it. The
        params option gives the query parameters, encoded for the URL. With observe set to
        response, a call gives the whole response, with its status and headers, such as the
        address of what a POST created.
      </p>
      <p i18n>
        A task is what a resource and a mutation take, so a component uses the service's methods
        as they are. A resource whose loader reads a signal sends again when the signal changes:
      </p>
      <tk-code-block [code]="serviceUse"></tk-code-block>

      <h2 i18n>Testing requests</h2>
      <p i18n>
        The package has test helpers in its testing entry point. They replace the transport with
        one that keeps each request until the test answers it, so no request leaves the test, and
        the app's interceptors still run. The harness answers a request by its URL, or by its verb,
        URL, headers and body, and waits until the page shows the answer. Verify fails when a
        request was not answered:
      </p>
      <tk-code-block [code]="test"></tk-code-block>
      <p i18n>
        The same harness works for a service: a test bed with no component gives the service, and
        the harness answers its requests. The package's documentation has the details, in its
        testing section, in <code>docs/http.md</code>.
      </p>
    </article>
  `,
  imports: [CodeBlock],
})
export class HttpRequests {
  readonly addHttp = ADD_HTTP;
  readonly main = MAIN;
  readonly todos = TODOS;
  readonly staticFile = STATIC_FILE;
  readonly param = PARAM;
  readonly query = QUERY;
  readonly demoTransport = DEMO_TRANSPORT;
  readonly mutation = MUTATION;
  readonly interceptor = INTERCEPTOR;
  readonly service = SERVICE;
  readonly serviceUse = SERVICE_USE;
  readonly test = TEST;
}
