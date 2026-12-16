# Improvements to do in `@tinker/functional`

Known limitations of the functional library, written down so they are not forgotten. Each entry
says what the problem is, why it matters, and what to do. The gaps of the rest of the repository
are in the [issue tracker](https://github.com/ducthang-vu/tinker/issues).

## Optics (`src/lib/optics/`)

### 1. `prop` copies a record into a plain object

**Problem.** `prop`'s `set` copies with a spread, so a class instance comes back as a plain object
without its prototype.

**To do.** Nothing for records. If optics over class instances are wanted, add a lens that copies
through a `with`-style method of the class.

### 2. `follow` gives the same path only for the same optic object

**Problem.** `follow(p.lines, entry(2))` builds a new `entry` optic on each call, so each call gives
a new path. Code that keys state by path (a form's fields) must keep the optic, or the
path, in a variable.

**To do.** If it matters, give the ready-made optics an identity by their arguments (`at(0)`
always the same object), or key `follow` by a description of the optic.

### 3. A path is equal to every other path under `toEqual`

**Problem.** A path has no data of its own, so a deep equality that reads only keys, such as
Vitest's `toEqual`, finds any two paths equal. `===` tells them apart.

**To do.** Nothing in the library: compare paths with `===`. If tests trip on it, give each path
an own, non-enumerable description that deep equalities read.

## Testing (`src/testing/`)

### 4. No virtual time for tests

**Problem.** `@tinker/functional/testing` provides the law checkers, but nothing like RxJS's
`TestScheduler`. Code that depends on time (`delay`, `timeout`, a `Stream` that waits) is tested
with real timers, or with Vitest's fake timers, which only test runners that have them provide.

**To do.** Read time through a scheduler that `delay` and `timeout` take, and add a virtual one
to `@tinker/functional/testing` that a test advances by hand, so a test of timed code runs
instantly and the same way in any test runner.
