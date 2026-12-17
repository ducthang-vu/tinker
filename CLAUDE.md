# Tinker: notes for Claude

Tinker is a learning frontend framework in TypeScript, modelled on Angular:
signals, dependency injection, components and directives, change detection.

## Before exploring the code

Run `npm run repo-map -- --format markdown` and read the `.repo-map.md` of the
folder you work in: `packages/<name>/.repo-map.md` or `examples/<name>/.repo-map.md`,
`packages/core/src/<module>/.repo-map.md` for a module of core, and the root `.repo-map.md`
for the files outside them. Each is one line per file (its
imports), and one line per exported name (its signature). It is about a quarter of the
size of the generated declarations, so it is the cheapest way to find where something
lives. The maps are committed, and `npm test` fails when one is out of date: regenerate
them after changing exports or imports. Each package has its own map, so a change in one
package changes only its map.

## Layout

- `packages/core` (`@tinker/core`): signals, di, view and utils, each module with a public
  `index.ts`. `packages/core/src/public_api.ts` re-exports them as `tinker`.
- `packages/functional` (`@tinker/functional`): the functional library (Maybe, Either, Task,
  Stream, Emitter). Its public API is `src/public_api.ts`; its law checkers for monads are
  `@tinker/functional/testing` (`src/testing/public_api.ts`).
- `packages/testing` (`@tinker/testing`): helpers for testing Tinker apps. It has no API yet, and the core package's own tests do not use it.
- `packages/http` (`@tinker/http`): HTTP. Apps inject `HttpClient` (one method per verb, each giving a `Task`), which sends through `HTTP_BACKEND` (`FetchHttpBackend`); the backend runs the interceptors around `HTTP_TRANSPORT` (native `fetch`).
- `packages/router` (`@tinker/router`): routing. `provideRouter(routes)` provides a `Router` (the URL and the matched route as signals, and `navigate`), over `Location` (the URL and history state), which reads the browser through `PlatformLocation`.
- `packages/forms` (`@tinker/forms`): forms. `form(model, rules)` is a tree of fields over a signal
  holding the model: each node's value is a `focus` of it, and `disabled` rules disable nodes.
- `examples/basics` (`@tinker/example-basics`): the example app, its own package. It imports from `@tinker/core`, and `npm run dev` opens it.
- `scripts/`: the repo-map generator and its tests.

Each entry point of a package is an `index.ts` over a `public_api.ts` that only re-exports
(see CONVENTIONS.md, "Entry points"): code never imports an entry point by a relative path.

## Commands

- `npm test`, `npm run coverage`: tests; coverage must stay at 100% lines and branches.
- `npm run typecheck`, `npm run build`: these run TypeScript 7 (`typescript7`).
  Do not use a bare `npx tsc`: it runs TypeScript 6 (the `typescript` package,
  used only by ESLint's parser).
- `npm run lint` and `npm run format`: ESLint is the only formatter. Every
  chain of calls is split with one call per line.

## Conventions

Read `CONVENTIONS.md` before writing code (DI and factories, no `any`,
`Maybe`/`Either`, tests next to their files). The [issue tracker](https://github.com/ducthang-vu/tinker/issues) lists
known gaps and planned work; check it before adding something it already covers.

Never import `@tinker/testing` in `packages/core`, not in its source and not in
its tests: the testing package depends on core, so core must not depend on it.
Core tests use only what is inside core.

## Agent instructions

The rules for every AI agent (design patterns, SOLID, declarative code,
where flow control is allowed) are in [AGENTS.md](AGENTS.md). Follow them.

Before opening any pull request, rebase the branch onto the latest `origin/main` and run the
checks again. Open the pull request only after that (see AGENTS.md). Never open a pull request,
or push to `main`, unless the user asks.
