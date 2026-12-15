# Conventions

How code is written in Tinker. Known gaps and planned work are in the
[issue tracker](https://github.com/ducthang-vu/tinker/issues).

## Services get collaborators through DI, not `new`

A service (an `@Injectable` class) does not `new` another class that does
work: it injects it, or a factory for it.

```ts
// No
const view = new View(host, component, nodes, this.renderer);

// Yes
private readonly views = inject(ComponentViewFactory);
const view = this.views.create(host, component, nodes);
```

A factory is an `@Injectable` next to the class it creates (e.g.
`ComponentViewFactory` in `runtime/component-view.ts`). It injects the app's services the object needs,
and `create(...)` takes what differs per object. Every factory is listed in
the engine's default providers, so a test (or an app) can replace it:

```ts
bootstrap(App, { providers: [provide(ComponentViewFactory, { useClass: RecordingViewFactory })] });
```

Exempt: values (`Maybe`, `Either`, `Task`, `ForwardRef`), data holders
(`ElementContext`), pure parsing (`HostBindings`, `ExpressionParser`),
helpers holding state for a single call (`RunFirstNow`), and the internals
of `signals`, `di` and `functional`. Tests may always use `new`.

## Modules and files

- Each module (`signals`, `di`, `view`, `functional`) has an `index.ts`
  listing its public API explicitly, with a test pinning the exported values.
- Files under a module's `internal/` do not import from outside that module
  (shared `packages/core/src/utils` and `packages/functional/src` are fine).
- `view` uses only the public APIs of `di` and `signals`.
- A component's template and CSS files (`templateUrl`, `styleUrls`) are in the component's
  folder, with the component: `notice/notice.ts`, `notice/notice.html`, `notice/notice.css`.
- Tests live next to the file they test: `component-view.ts` → `component-view.test.ts`.

## Entry points

An entry point is a file a package's `exports` names: the main one (`@tinker/http`) and the
secondary ones (`@tinker/http/testing`). Each is a folder with two files, as in Angular:

- `index.ts`, with one statement: `export * from "./public_api.ts";`. The package's `exports`
  and the `@tinker/*` paths of `tsconfig.json` point at it.
- `public_api.ts`, the list of the entry's public names: only re-exports (`export … from`) and
  comments.

The main entry point is `src/`, and a secondary entry point `x` is `src/x/`. The code is
elsewhere in the package: in `src/lib/`, or in core's modules.

- Code, tests included, never imports an entry point's `index.ts` or `public_api.ts` by a
  relative path: it imports the file that declares the name. The `index.test.ts` beside an entry
  point, which pins its exports, is the one file that imports `./index.ts`.
- An entry point reaches another one by its package specifier (`@tinker/http`), never by a path.
- Core's modules (`signals`, `di`, `view`, …) keep their own `index.ts`: they are boundaries
  inside core, not entry points.

`npm run entry-points:check` (part of `npm test`, and a step of the checks) fails when an entry
point breaks this layout, or a file imports one by a relative path.

## Code style

- Standard TC39 decorators (not TypeScript's experimental ones).
- Classes with static factories; private constructors where possible.
- Composition over inheritance. A class that must not be subclassed (its
  guarantees depend on it) is marked `@final` (`packages/core/src/utils/final.ts`): a
  subclass throws at creation.
- Dependencies with `inject()` only: no constructor injection, and no
  Service Locator in the public API.
- No `any` (`strict` already forbids implicit ones). Prefer a precise type,
  `unknown`, or `never` (e.g. `new (...args: never[]) => T` for any
  constructor). To use `any` on purpose, say why, where it is used:
  `// eslint-disable-next-line @typescript-eslint/no-explicit-any -- why`.
  Every disable comment must name its rules and give a reason; unused ones
  are errors.
- Members are `private readonly` by default. Make a member public, or drop
  `readonly`, only when it is proven necessary: something outside the class
  uses it, or it is part of the API. Check each new member for this when you
  add it, not later.
- Lookups that may find nothing return `Maybe`, not `T | undefined`.
  Operations that may fail return an `Either`, a box holding a Right (the value) or
  a Left (the error). The caller handles the Left, or matches it and throws to go back
  to exceptions. A public function at the edge of the app, such as `bootstrap`, throws
  directly: the caller has nothing else to do with the error.

## Documentation: every function and method has TSDoc

Each function and each method of a package listed in `DOCUMENTED_PACKAGES` (in
`eslint.config.js`) has a TSDoc block, checked by ESLint (`jsdoc/require-jsdoc`,
`jsdoc/require-param`, `jsdoc/require-returns`, `jsdoc/require-throws`):

- a description, saying what it does, not how;
- a `@param` for each parameter, saying what it is, with the name first;
- a `@returns` when it returns a value (not for `void`);
- a `@throws` for each error it throws on purpose (a `throw` the function chooses to make, such
  as a precondition check or a `throw new Error(...)`), naming the error and when it is thrown.
  A function that only lets an error from a caller's callback pass through does not need one:
  its description says so.

`@example` and `@privateAPI` are optional. Tests and inline callbacks are exempt.
The generated API reference shows these blocks, so write them for a reader of the API. An
export that is not for apps is marked `@privateAPI`, with what an app should use instead.

```ts
/**
 * Keep the value only if `predicate` accepts it.
 *
 * @param self The Maybe to filter.
 * @param predicate Tells whether a Some's value is kept.
 * @returns `self` when it is a Some whose value passes, otherwise a None.
 */
export function filter<T>(self: Maybe<T>, predicate: (value: T) => boolean): Maybe<T> { ... }
```

## Formatting

ESLint formats the code (`npm run format` fixes, `npm run lint` checks),
with the @stylistic rules configured in `eslint.config.js`:

- 2-space indent, double quotes, semicolons, trailing commas on multiline;
- **every chain of calls is broken, one call per line**:

  ```ts
  const label = maybe
    .map((user) => user.name)   // after the first call, each `.call()` on its own line
    .getOrElse("anonymous");
  expect(view.host.textContent)
    .toBe("2");
  ```

- lines are at most 100 characters: ESLint reports longer ones, but does not
  rewrap them, so break them by hand.

There is no Prettier: it would join chains back onto one line.

TypeScript runs side by side: the `typescript` package is TypeScript 6,
used only for its API by typescript-eslint (which does not support
TypeScript 7 yet); `typescript7` is the compiler, run by the `build` and
`typecheck` scripts. Use those scripts: a bare `npx tsc` runs TypeScript 6.

## Tests

- 100% line and branch coverage (`npm run coverage` fails below it).
- A property-based test (fast-check) sets its `seed`, and not `numRuns`: the number
  of runs is set once, in `vitest.setup.ts`. It is 200, or `PROPERTY_RUNS` when that
  is set. The checks of a pull request set `PROPERTY_RUNS=50`; main and local runs
  make the full 200. With the same seed, a shorter run checks the first cases of the
  full one. To run the short checks locally: `PROPERTY_RUNS=50 npm test`.
- Typecheck (`npm run typecheck`), lint (`npm run lint`) and build
  (`npm run build`) pass.
