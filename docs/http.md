# HTTP with `@tinker/http`

An app sends requests with `HttpClient`, reads with `httpResource`, and changes the server with
the mutations (`httpPost`, ...). All of them go through `HTTP_BACKEND`, which is
`FetchHttpBackend`. It runs the interceptors, outermost first, around the send, which is `fetch`.
`HTTP_PROVIDERS` provides the client, the backend, and the XSRF interceptor (see
[XSRF protection](#xsrf-protection)).

## The client

`HttpClient` is a service with one method per verb, each `request` with the verb filled in. A call
returns a `Task` from `@tinker/functional`: nothing is sent until the task runs, and cancelling it
aborts the request. The value is the body of the response.

```ts
@Injectable()
class TodoApi {
  private readonly http = inject(HttpClient);

  list(page: number): Task<Todo[], HttpError | Error> {
    return this.http.get("/todos", { params: { page }, parse: todoList });
  }

  create(todo: NewTodo): Task<Todo, HttpError | Error> {
    return this.http.post("/todos", todo, { parse: todoOf });
  }
}
```

- `get(url, options)` and `delete(url, options)` send no body. `query`, `post`, `put` and `patch`
  take the body after the URL: `post(url, body, options)`. `request(method, url, options)` sends
  any verb, with `body` in its options: `request("DELETE", "/todos", { body: ids })`.
- The options are those of a request (`params`, `headers`, `responseType`, `fetchOptions`,
  `timeout`, `context`; see below), `parse`, which checks the body (see
  [Checking the body](#checking-the-body)), and `observe`.
- `observe: "response"` gives the whole response, with its status and headers, in place of the
  body: `http.post("/todos", todo, { observe: "response" })` is a
  `Task<HttpResponse<unknown>, ...>`, whose `headers.location` names what was made.
- A task is what `resource` and `mutation` take, so a service method plugs into them:
  `resource(() => api.list(page()), { default: [] })`, `mutation((todo: NewTodo) => api.create(todo))`.
- The failures are those of the backend: an `HttpError` for a status that is not 2xx, an `Error`
  for a body that is not valid JSON, a body `parse` refuses, or a network failure.

## Sending a request

Underneath the client, a request is an `HttpRequest`, and `HTTP_BACKEND` sends it. Its task gives
the whole response, with a body that is not checked.

```ts
import { run } from "@tinker/functional";

const backend = inject(HTTP_BACKEND);
const outcome = backend.handle(new HttpRequest("GET", `/users/${id}`));
run(outcome, {
  ok: (response) => render(response.body),
  error: (failure) => showError(failure),
});
```

- `method` is any verb, sent as given: `"PROPFIND"` is as good as `"GET"`. HTTP methods are
  case-sensitive and open.
- `new HttpRequest(method, url, { params, headers, body, responseType, fetchOptions, timeout,
  context })`:
  the options are optional, and the constructor fills in what is left out, so a request always
  has `params` and `headers` (empty when none are given), `body` (`undefined` when there is
  none), `responseType` (`"auto"`), `fetchOptions` (empty) and `context` (an empty one; see
  [Context](#context)).
- `params` are the query parameters. `url` stays as written, and `urlWithParams` is what the
  transport is sent: the params encoded (with `URLSearchParams`) and added after a `?`, or after
  an `&` when the URL already has a query, and before a `#fragment`. A number or a boolean is sent as its text, an array
  as repeated keys, and `undefined` leaves the param out, so an optional filter needs no check:

  ```ts
  new HttpRequest("GET", "/todos", { params: { q: "milk & eggs", tag: ["a", "b"], page: 2, owner: undefined } });
  // sent: /todos?q=milk+%26+eggs&tag=a&tag=b&page=2
  ```

- `fetchOptions` are what fetch takes besides the verb, headers, body and signal, which the
  backend sets and these cannot override: `credentials` (`"include"` sends cookies to another
  origin too), `cache`, `mode`, `redirect`, `referrerPolicy` and `keepalive`. An interceptor can
  set them for every request: `next(request.clone({ fetchOptions: { ...request.fetchOptions,
  credentials: "include" } }))`.
- A body that fetch takes as it is, is sent as it is: a string, a `Blob`, `FormData`,
  `URLSearchParams`, an `ArrayBuffer` or a typed array, a `ReadableStream`. fetch sets the
  content type of `FormData` (with its boundary) and of `URLSearchParams`. Any other body is sent
  as JSON, with `content-type: application/json` unless the request sets one.
- A request never changes. `request.clone({ ... })` gives a new one with the fields it names
  (`method`, `url`, `params`, `headers`, `body`, `responseType`, `fetchOptions`, `timeout`,
  `context`)
  replaced, and every other field
  kept. A `body` key set to `undefined` removes the body.
- A response has its `status`, its `headers`, and its `body`. `responseType` says how the body is
  read:

  | `responseType` | The body |
  |---|---|
  | `"auto"` (default) | Parsed when the content type is JSON: `application/json`, or any `+json` type such as `application/problem+json`, whatever its parameters and case. The text otherwise, and `undefined` when it is empty. |
  | `"text"` | The text, whatever the content type; `""` when it is empty. |
  | `"blob"` | A `Blob`, for a download: an image, a PDF. |
  | `"arrayBuffer"` | An `ArrayBuffer` of the bytes. |
  | `"stream"` | Not read: the body is a `ReadableStream` of its bytes, for the interceptors. The client gives it as a stream of chunks (see [Streamed responses](#streamed-responses)). |

  The client, `httpResource` and the mutations take `responseType` in their options.
- A status that is not 2xx fails with an `HttpError`, which carries the whole `response` and the
  `request` as the transport sent it, after the interceptors. Its message names both, e.g.
  `GET /api/todos: HTTP 404`, so a log line says which request failed. When its
  body says it is JSON and is not valid JSON (an HTML error page from a proxy, say), the body is
  its text, so the caller still gets the `HttpError` with the status.
- A 2xx response whose body says it is JSON and is not valid JSON fails with an `Error` that
  names the request, with the parse error as its `cause`. A network failure fails with an
  `Error`.

## Streamed responses

A verb with `responseType: "stream"` gives a `Stream` (from `@tinker/functional`) of the body's
chunks, instead of a `Task`. It is the same request as any other, with the same verb, URL and
options:

```ts
const decoder = new TextDecoder();
const chunks = http.get("/events", { responseType: "stream" });
run(chunks, {
  next: (chunk) => console.log(decoder.decode(chunk, { stream: true })),
  ok: (response) => console.log(response.status, response.headers),
  error: (error) => console.error(error),
});
```

- Each item is a `Uint8Array`, the bytes of one chunk as they arrive. Nothing is decoded: a
  multi-byte character can be split across two chunks, so decode with `TextDecoder` in streaming
  mode, as above.
- The stream ends with the response's `status` and `headers`, without a body. A body-less
  response (a 204, say) gives no items, and ends at once.
- A status that is not 2xx ends the stream with an `HttpError`, and a network failure before the
  response ends it with an `Error`. A failure while the body is read ends it with that `Error`,
  after the chunks read before it.
- The request is sent when the stream is subscribed to, and each subscription sends its own. Like
  any stream, it is cold.
- Cancelling the stream cancels the request, or the body if it is being read. After its end,
  cancelling does nothing.
- `parse` and `observe` do not apply: the chunks are not checked, and the response is what the
  stream ends with.
- `httpResource` takes `responseType: "stream"` too: its value is the latest chunk, as bytes, and
  `default` is the value of a body with no chunks. Its `parse` does not apply. See
  [`resource.md`](resource.md#streams).
- The interceptors see the response head, and its body is the unread stream: the chunks do not
  pass through them.
- The timeout covers the response head only. The body is read after it, so a long stream is not
  cut off by `timeout`.
- Only the verbs of `HttpClient` take `responseType: "stream"`. The Task overloads take every other
  response type, so the type of a call says which one it gives.

## Interceptors

An interceptor gets the request and `next`, which sends the request on, and returns the
outcome. It can change the request before `next`, change the response after it, or answer
without calling `next`. It changes the request by passing a clone on, which keeps every field
it does not replace, the context included:

```ts
const auth: HttpInterceptor = (request, next) =>
  next(request.clone({ headers: { ...request.headers, authorization: token() } }));
```

Interceptors are provided under `HTTP_INTERCEPTORS`, a multi-token, outermost first:

```ts
providers: [provide(HTTP_INTERCEPTORS, { useValue: auth })];
```

An interceptor that needs a service is provided with `useFactory`. The factory runs once, where
`inject` works, and returns the interceptor, which keeps what it injected:

```ts
providers: [
  provide(HTTP_INTERCEPTORS, {
    useFactory: (): HttpInterceptor => {
      const session = inject(Session);
      return (request, next) =>
        next(request.clone({ headers: { ...request.headers, authorization: session.token() } }));
    },
  }),
];
```

The interceptor itself is a plain function, which may run outside any injection context: it calls
`inject` only in the factory, never in the function it returns.

## Timeout

`fetch` has no timeout of its own: a request waits until the browser gives up, often after
minutes, so a server that never answers keeps a resource loading all that time. `timeout`, in
milliseconds, limits how long a request may take, from the send to the end of the body (to the
response head for `responseType: "stream"`, see [Streamed responses](#streamed-responses)). Past it,
the request is aborted and fails with a `TimeoutError` (from `@tinker/functional`, holding the
`milliseconds`). There is no limit unless one is set.

```ts
http.get("/todos", { timeout: 10_000 });
httpResource("/todos", { default: [], timeout: 10_000 });
httpPost("/todos", { timeout: 10_000 });
new HttpRequest("GET", "/todos", { timeout: 10_000 });
```

- A resource's `timeout` in its options goes with every request it sends, and a request's own
  `timeout` wins over it.
- The timeout is a field of the request, so an interceptor reads it (`request.timeout`) and can
  change it (`request.clone({ timeout })`). The backend applies it after the interceptors, around
  the send and the reading of the body, so a body that stops arriving times out too.
- The time the interceptors take before the send is not counted.
- The backend waits with the app's `TIMER_SCHEDULER` (from `@tinker/core`; `setTimeout` by
  default). A test provides `virtualTimers()` from `@tinker/functional/testing` under it, and moves
  the clock with `advanceBy`, so a timeout is tested without waiting for it:

  ```ts
  const timers = virtualTimers();
  TestBed.providers(...provideHttpTesting(), provide(TIMER_SCHEDULER, { useValue: timers }));
  // send a request with { timeout: 10_000 }, then:
  timers.advanceBy(10_000); // the request fails with a TimeoutError now
  ```

## XSRF protection

A server that keeps its session in a cookie can be sent a request that changes data by a page on
another site: the browser sends the cookie with it. Against that, the server sets a cookie the
page can read, `XSRF-TOKEN`, and rejects a request that changes data unless a header,
`X-XSRF-TOKEN`, carries the same value. Another site cannot read the cookie, so it cannot set the
header.

`HTTP_PROVIDERS` has the client's part, on by default: an interceptor that copies the cookie into
the header. A server that does not set the cookie sees no change.

- It adds the header on a verb that changes data: any verb but `GET`, `HEAD`, `OPTIONS` and
  `QUERY`.
- It adds it only to the page's own origin, a relative URL or one on the same origin, so the
  token never goes to another site.
- It adds nothing when the cookie is missing or empty, and never replaces a header the request
  sets itself, in any case.
- It reads the cookies through `PAGE_COOKIES`. In a browser that reads the document; a server
  provides its own, from the request. Where the app gives it no page, it sends no token.
- In development, a write that goes out with no token to the page's origin, or with no page
  at all, is reported through `DEV_WARNING`, since the server will reject it.
- It is an interceptor like the others, so it runs where `HTTP_PROVIDERS` stands in the list of
  providers: an app's interceptor listed after `HTTP_PROVIDERS` sees the request with the header.

### Pending work on a server

Each request is pending work (`PendingTasks`) while it runs, so a server's `renderToString` waits
for it, and the page it renders holds the response, not the loading state.

### Relative URLs on a server

A browser's `fetch` resolves a relative URL against the page's base; on a server, `fetch` has no
page, and takes only an absolute URL. So the default transport resolves the URL against the base of
`DOCUMENT` first: on a server rendered by `@tinker/ssr`, `data/books.json` on `/it/` is sent to
`https://<the request's host>/it/data/books.json`. In the browser nothing changes.

It resolves the URL the interceptors give, so an app that wants a request to go elsewhere rewrites
it in an interceptor, and an absolute URL is sent as it is. For example, a server that reaches its
API on an internal host:

```ts
const internalApi: HttpInterceptor = (request, next) =>
  request.url.startsWith("/api/")
    ? next(request.clone({ url: `http://api.internal${request.url}` }))
    : next(request);
```

In development, a proxy of the dev server does the same for the browser. With no `DOCUMENT`, or
with a base that is not absolute, the URL is sent as it is.

### Session cookie on a server

A browser sends the page's cookies with each request to its own origin. On a server, native `fetch`
sends none, so a request that acts for the user needs them copied. `cookieInterceptor` copies the
cookies from `PAGE_COOKIES`, which the server provides per request from the incoming request, and it
sends them only to the page's own origin. It is not a default:

```ts
provide(PAGE_COOKIES, { useValue: () => request.headers.get("cookie") ?? "" });
provide(HTTP_INTERCEPTORS, { useFactory: cookieInterceptor });
```

`HTTP_XSRF_CONFIG`, provided before `HTTP_PROVIDERS` or after it, renames the cookie and the
header, or turns the interceptor off:

```ts
bootstrap(App, {
  providers: [
    provide(HTTP_XSRF_CONFIG, { useValue: { cookieName: "csrftoken", headerName: "X-CSRFToken" } }),
    ...HTTP_PROVIDERS,
  ],
});

provide(HTTP_XSRF_CONFIG, { useValue: { enabled: false } }); // a server with no such check
```

## Context

An `HttpContext` is what the interceptors know about a request beyond what is sent: a map from
tokens to values, which can be empty. A token is typed and has a default, so `get` always gives a
value, the one set or the default:

```ts
const SKIP_AUTH = new HttpContextToken("SKIP_AUTH", () => false);

const context = new HttpContext().set(SKIP_AUTH, true);
context.get(SKIP_AUTH); // true
new HttpContext().get(SKIP_AUTH); // false, the default
```

- A context never changes: `set` and `delete` return a new one.
- `has(token)` tells whether a token is set, even to its default value.
- The default is a function, called on each lookup of an unset token, so an object or an array
  default is a new one each time.
- Tokens are compared by identity: two tokens with the same name are different keys.

A request carries a context in `context`, which is never sent. It may be left out where a
request is made, and is always there where it is read: the constructor of `HttpRequest` gives a
request an empty context when it is given none, so `request.context.get(token)` needs no check.

```ts
export const SKIP_AUTH = new HttpContextToken("SKIP_AUTH", () => false);

const auth: HttpInterceptor = (request, next) =>
  request.context.get(SKIP_AUTH)
    ? next(request)
    : next(request.clone({ headers: { ...request.headers, authorization: token() } }));

const news = httpResource("/news", { default: [], context: new HttpContext().set(SKIP_AUTH, true) });
const login = httpPost("/login", { context: new HttpContext().set(SKIP_AUTH, true) });
backend.handle(new HttpRequest("GET", "/public", { context: new HttpContext().set(SKIP_AUTH, true) }));
```

- `httpResource` takes `context` in its options, for every request, and in its request form; a
  request's own context wins over the options'. The mutations take `context` in their options.
- An interceptor passes a changed context on to the inner ones with a clone:
  `next(request.clone({ context: request.context.set(ATTEMPT, 2) }))`.
- The in-memory transport of `@tinker/http/testing` does not see the context: it is not sent, so
  the `request` of a `TestRequest` has an empty one. The interceptors, which run before it, see
  it.

## Testing

`HTTP_TRANSPORT` is the one instance that touches the network: native `fetch`. A test provides a fake `fetch`, so no
request leaves the test, and the interceptors still run in front of it:

```ts
const fakeTransport: HttpTransport = async () =>
  new Response(JSON.stringify({ id: 1 }), { headers: { "content-type": "application/json" } });
providers: [provide(HTTP_TRANSPORT, { useValue: fakeTransport })];
```

`@tinker/http/testing` has what an app's tests need. `provideHttpTesting()` gives the HTTP
providers over an in-memory transport, `memoryTransport()`: it records each request and keeps it
pending until the test answers it, so the test plays the server. The backend, the interceptors and
the mapping of a non-2xx status to an `HttpError` run as in the app.

```ts
const fixture = TestBed.providers(...provideHttpTesting())
  .component(TodoList)
  .build();
const http = new HttpTestingHarness(fixture);

expect(fixture.root.text()).toBe("Loading");
await http.respond("/api/todos", [{ id: 1, title: "Milk" }]);
expect(fixture.root.text()).toContain("Milk");
http.verify();
```

- The transport is provided before the fixture is built, so a request the component sends while
  it is created (a field `httpResource(...)`) is pending when `build()` returns. The harness holds
  no state, so one made afterwards finds it.
- `expectOne(match)` returns the one pending request `match` takes, and throws when none or
  several match, listing what is pending. `respond(match, ...)` takes the same matches. A match is
  one of:
  - a URL. A URL without a query matches the path, whatever the params (`"/todos"` takes
    `/todos?page=2`); a URL with one matches the path and the query exactly;
  - a shape, `{ method, url, headers, body }`, where a field left out takes any value and each one
    given must match. `headers` are those the request has, among others, with names in any case.
    `body` is equal by content (a JSON body as data, whatever the order of its keys):

    ```ts
    http.expectOne({ method: "POST", url: "/todos", body: { title: "Milk" } });
    http.expectOne({ headers: { authorization: "Bearer t0k3n" } });
    ```

  - a predicate over the `HttpRequest`, for anything else.
- `expect(match)` returns every pending request `match` takes, one or more, in the order they were
  sent, and throws when none matches. It is for a match that takes several requests, such as the
  reads of a list:

  ```ts
  http.expect({ method: "GET", url: "/todos" })
    .forEach((pending) => pending.respond([]));
  ```

  `expectOne` is `expect` that also throws when more than one matches.
- The `request` of a `TestRequest` is read back from what was sent: its `url` is the path, and its
  `params` are the query, decoded, with a repeated name as an array.
- A `TestRequest` has the `request` as it was sent (after the interceptors, a JSON body parsed
  back), and `respond(body, { status, headers })` or `fail(error)`. A body that fetch takes (a string,
  a `Blob`, bytes, ...) is answered as it is, `undefined` as an empty body, anything else as JSON.
  A request is answered once.
- `respond(match, body, init)` on the harness waits for the requests sent so far (an interceptor
  may delay the send), answers, and waits until the app has rendered the answer.
- A request its caller aborts (a resource that requests again) rejects, has `cancelled` set, and
  is no longer pending.
- `verify()` throws when a request is still pending, naming each one.
- Each `provideHttpTesting()` makes its own transport, so two fixtures never share requests.
- Only requests through `HTTP_BACKEND` are seen: code that calls `fetch` itself is not.

## Resources

`httpResource(source, { default })` is a resource whose loader is a read. Its value is the
response body, and a failure is in `error`. See [`resource.md`](resource.md) for the state, `set`,
and `reload`.

The source is a URL, which is sent as a GET, or a function. A function reads signals, so when one
changes the request is sent again, and the one in progress is aborted:

```ts
const todos = httpResource<Todo[]>("/api/todos", { default: [] });
const user = httpResource<User>(() => `/users/${id()}`, { default: emptyUser });
```

A function can also return a request, with a verb and a body, sent as JSON like any other.

**A resource is only for reading data, and its request must be idempotent.** A resource sends its
request again whenever a signal it reads changes, and on `reload()`, so sending it twice must
change nothing on the server.

- `GET` and `QUERY` are the usual verbs: a `GET` for a read that fits in the URL, a `QUERY` for one
  whose question is the body.
- Another verb is allowed when the app developer judges that the request only reads. GraphQL is
  the common case: its queries are usually sent as a `POST`.
- A request that changes data is a [mutation](#mutations), never a resource.

```ts
const found = httpResource<Todo[]>(
  () => ({ method: "QUERY", url: "/api/todos", body: { term: term() } }),
  { default: [] },
);
const todos = httpResource<TodosResult>(
  () => ({ method: "POST", url: "/graphql", body: { query: TODOS, variables: { page: page() } } }),
  { default: emptyResult },
);
```

`params` and `headers` in the options are sent with every request; a request's own `params` and
`headers` win over them, name by name. `fetchOptions` in the options go with every request.
`timeout` in the options limits every request, and a request's own `timeout` wins over it.
`parse` checks the body of each response (see [Checking the body](#checking-the-body)).

```ts
const todos = httpResource<Todo[]>(
  () => ({ method: "GET", url: "/api/todos", params: { q: term(), page: page() } }),
  { default: [], params: { size: 50 }, fetchOptions: { credentials: "include" } },
);
```

When the function returns `undefined`, nothing is sent: the value is kept and the state is
`"idle"`. This is how a request waits for its inputs:

```ts
const user = httpResource<User>(() => (id() === undefined ? undefined : `/users/${id()}`), {
  default: emptyUser,
});
```

On a server, a resource's `ssr` option says what the render does with its request (see
[Server rendering](server-rendering.md#handing-data-to-the-browser)):

- `"transfer"`, the default: the server loads it and hands the response to the browser, whose
  first load of the same request takes it instead of sending the request. Only a response the
  resource accepted is handed over: one its `parse` took, and, with the response type `"auto"`,
  one that is JSON.
- `"skip"`: the server does not send it; the resource stays `"loading"` there, and the browser
  sends it. For data the server cannot or should not load: the user's own, slow or live data.

## Mutations

There is one factory per verb: `httpPost`, `httpPut`, `httpPatch` and `httpDelete`. Each returns
a `mutation` (see [`resource.md`](resource.md)) whose calls go through `HTTP_BACKEND`, so the
interceptors apply. The input of a call is the JSON body for POST, PUT and PATCH. DELETE sends no
body, and its input only builds the URL.

```ts
const create = httpPost<NewTodo, Todo, Todo[]>("/todos", {
  resource: todos,
  onSuccess: (current, made) => [...current, made],
});
create.mutate({ title: "write docs" });

const remove = httpDelete<number>((id) => `/todos/${id}`, { resource: todos });
remove.mutate(todo.id);
```

- **The URL** is a string, or a function of the input.
- **`params`** are fixed, or a function of the input, like the URL:
  ``httpPut((todo) => `/todos/${todo.id}`, { params: (todo) => ({ notify: todo.shared }) })``.
- **`headers`**, **`fetchOptions`**, **`responseType`**, **`timeout`** and **`context`** go with
  every call of the mutation.
- **`parse`** checks the body of each response (see [Checking the body](#checking-the-body)).
- **The result** is the response body. A status that is not 2xx is the error, and it leaves the
  resource alone.
- **The options** are the mutation's: `resource`, `onSuccess`. Calls run in parallel, as they do
  for any mutation.

The verbs are separate functions because each one has a different body rule. A verb that is not
listed is not built in yet.

## Checking the body

Without a check, the body of a response is taken as the type the caller names:
`httpResource<Todo[]>` trusts the server. `parse` in the options of the client, of `httpResource`
and of the mutations checks each body. It takes the body and returns an `Either`: a `Right`
holding the value, which is the call's value, the resource's value or the mutation's result, or a
`Left` holding an `Error` that says why the body was refused.

```ts
const todoList = (body: unknown): Either<Todo[], Error> =>
  Array.isArray(body) && body.every(isTodo)
    ? Right.of(body)
    : Left.of(new Error("expected a list of todos"));

const todos = httpResource("/api/todos", { default: [], parse: todoList });
```

- The type of the value comes from `parse`, so the call needs no type argument.
- A refused body is the error, as a failed request is: `The body of GET /api/todos is not valid:
  expected a list of todos`, with the parser's error as its `cause`. A resource keeps its last
  value; a mutation leaves the resource alone.
- `parse` runs on the body as `responseType` reads it, and only for a 2xx response: a status
  that is not 2xx is still the `HttpError`.
- A schema library plugs in the same way:

  ```ts
  const parse = (body: unknown): Either<Todo, Error> => {
    const result = TodoSchema.safeParse(body);
    return result.success ? Right.of(result.data) : Left.of(result.error);
  };
  ```

