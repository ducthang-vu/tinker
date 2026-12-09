# Improvements to do in `@tinker/functional`

Known limitations of the functional library, written down so they are not forgotten. Each entry
says what the problem is, why it matters, and what to do. The gaps of the rest of the repository
are in the [issue tracker](https://github.com/ducthang-vu/tinker/issues).

## Optics (`src/lib/optics/`)

### 1. Only three kinds of optic

**Problem.** There are Isos, Lenses and Optionals. A case of a union (a Prism) and every item of
a list at once (a Traversal) have no optic yet, so a form over a union, or "touch every field",
must be written by hand.

**To do.** Add `Prism` (`preview`, `review`) and `Traversal` (`getAll`, `modify`), with their laws
in `@tinker/functional/testing`, and extend the kinds table of `compose`.

### 2. `prop` copies a record into a plain object

**Problem.** `prop`'s `set` copies with a spread, so a class instance comes back as a plain object
without its prototype.

**To do.** Nothing for records. If optics over class instances are wanted, add a lens that copies
through a `with`-style method of the class.

### 3. `byKey` loses its item when `set` changes the key

**Problem.** `byKey(keyOf, key).set(item, list)` writes `item` even when its key is not `key`.
The Optional then no longer finds it, which breaks the set-preview law.

**To do.** Decide whether such a write is refused (the list is returned as it was), or reported
in development mode.

### 4. `follow` gives the same path only for the same optic object

**Problem.** `follow(p.lines, byKey(keyOf, 2))` builds a new `byKey` optic on each call, so each
call gives a new path. Code that keys state by path (a form's fields) must keep the optic, or the
path, in a variable.

**To do.** If it matters, give the ready-made optics an identity by their arguments (`at(0)`
always the same object), or key `follow` by a description of the optic.

### 5. A path is equal to every other path under `toEqual`

**Problem.** A path has no data of its own, so a deep equality that reads only keys, such as
Vitest's `toEqual`, finds any two paths equal. `===` tells them apart.

**To do.** Nothing in the library: compare paths with `===`. If tests trip on it, give each path
an own, non-enumerable description that deep equalities read.
