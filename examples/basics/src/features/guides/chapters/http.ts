// Chapter 6 of the guides: sending HTTP requests. It starts with the simplest use, a resource that
// loads a list, then covers requests that depend on signals, failures, changing data with a
// mutation, interceptors, and calling the backend directly. The samples are data, shown by
// CodeBlock, and each one was built and run in a generated app against static files. The prose
// avoids the at sign before a keyword, since the template reads it as the start of a block.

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
  "// in the template: <button (click)=\"add.mutate({ title: 'New todo' })\">Add</button>",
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

const DIRECT = [
  "import { inject, Injectable } from \"@tinker/core\";",
  "import { run } from \"@tinker/functional\";",
  "import { HTTP_BACKEND, HttpError, HttpRequest } from \"@tinker/http\";",
  "",
  "@Injectable({ providedIn: \"root\" })",
  "export class TodoLoader {",
  "  private readonly backend = inject(HTTP_BACKEND);",
  "",
  "  load(onOk: (body: unknown) => void, onError: (message: string) => void): void {",
  "    run(this.backend.handle(new HttpRequest(\"GET\", \"/todos.json\")), {",
  "      ok: (response) => onOk(response.body),",
  "      error: (failure) => onError(",
  "        failure instanceof HttpError ? String(failure.response.status) : failure.message,",
  "      ),",
  "    });",
  "  }",
  "}",
].join("\n");

const DEMO_TRANSPORT = [
  "// Demo only: a fake server that answers /todo/3.json with a 404, since a static server cannot.",
  "const demoTransport = (url: string, init: RequestInit): Promise<Response> =>",
  "  url.endsWith(\"/todo/3.json\")",
  "    ? Promise.resolve(new Response(\"not here\", { status: 404 }))",
  "    : globalThis.fetch(url, init);",
  "",
  "bootstrap(App, {",
  "  providers: [",
  "    provide(HTTP_BACKEND, { useClass: FetchHttpBackend }),",
  "    provide(HTTP_TRANSPORT, { useValue: demoTransport }),",
  "  ],",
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
        A resource only reads, so its verb is GET or QUERY. A search whose criteria do not fit in
        the URL is a QUERY: the function returns a request, with the verb, the URL and the body,
        sent as JSON. A request can carry its own headers too, and the headers in the options are
        sent with every request. The demo's static server cannot answer a QUERY, so this one has
        no demo:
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

      <h2 i18n>Calling the backend directly</h2>
      <p i18n>
        A service that is not a resource can send a request itself. It makes an HttpRequest from
        the verb and the URL, gives it to the backend it injects, and runs what the backend gives
        back, with handlers for the answer and the failure:
      </p>
      <tk-code-block [code]="direct"></tk-code-block>

      <h2 i18n>Testing requests</h2>
      <p i18n>
        The package has test helpers in its testing entry point. They replace the transport with
        one that keeps each request until the test answers it, so no request leaves the test. The
        package's documentation has the details, in its testing section, in <code>docs/http.md</code>.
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
  readonly direct = DIRECT;
}
