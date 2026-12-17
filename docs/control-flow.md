# Control flow in templates: design

This page is the design of template control flow: `@if`, `@else`, `@match`, `@map`
(the list block), and the patterns they use. Each item is marked **done**,
**planned**, or **later**, so it is also the record of what exists.

## Principles

- **One core.** `@match` is the only branching construct. `@if` is sugar for it.
- **The pattern belongs to the case.** A `@match` subject is only a value. Each
  `@case` says what the value must look like, so a test is never a mode of the
  whole `@match`.
- **Cases are tried in order.** The first case that matches is shown. Later
  cases are not evaluated, so a later test can rely on the earlier ones failing.
- **Only the branch shown exists.** Each branch is an embedded view, owned by an
  anchor. Changing branch removes the old view and creates the new one. Staying
  on the same branch does nothing.
- **Names bound by a case exist only in its branch.**
- **The subject is evaluated once when it is a `@let`.** Written inline, it is
  evaluated again for each case.

## Expressions

Expressions are what a case or a `when` reads. Their grammar, from the loosest
operator to the tightest:

```
expression := conditional
conditional := coalesce ( "?" conditional ":" conditional )?   -- right-associative
coalesce   := equality ( "??" equality )*                      -- right side only for null or undefined
equality   := ... (see below)
additive   := term ( ("+" | "-") term )*
term       := power ( ("*" | "/") power )*
power      := operand ( "**" power )?                                   -- right-associative
operand    := number | string | boolean | null | "!" operand
            | "(" expression ")" | object | array | access
object     := "{" ( key ( ":" conditional )? ) ( "," ... )* "}"          -- { k } reads field k
array      := "[" ( conditional ( "," conditional )* )? "]"
access     := identifier ( ( "." | "?." ) identifier | "(" arguments? ")" )*  -- "?." yields undefined on null
arguments  := conditional ( "," conditional )*                 -- each argument is an expression
```

`?.` matches JavaScript: each `?.` guards only its own link. `user?.address.city`
throws when `user` is set and `address` is missing; write `user?.address?.city`
to guard both. Key modifiers (`(keydown.enter)`, `.esc`,
`.space`, ...) compare `KeyboardEvent.key`, so the names are `Enter`, `Escape`
and `" "` (a space).

| Item | Status | Notes |
|---|---|---|
| Fields and chains: `title`, `user.name` | done | bare names read from the component, or a `@let` |
| Calls: `count()`, `user().name`, `format(item.id, 2)` | done | arguments are expressions, evaluated in order |
| Safe navigation: `user?.name` | done | guards only its own link, as in JavaScript |
| Defaults: `name ?? "guest"` | done | the right side only for `null` and `undefined` |
| Object literals: `{ done: todo.done, title }` | done | a key with no value reads the field of that name |
| Array literals: `[a, b + 1]` | done | |
| `[class]="{ done: todo.done }"` | done | adds the classes of the truthy keys, removes the others; not on `<tk-container>` |
| Key modifiers: `(keydown.enter)`, `.esc`, `.space` | done | compare `KeyboardEvent.key`; see the note above |
| `$event` in handlers: `pick($event.key)` | done | the DOM event, or the value an output emits |
| Numbers: `2`, `0.5` | done | |
| `+ - * / **`, parentheses | done | JavaScript's precedence; `**` right-associative |
| `===`, `==` | done | `==` converts operands, as JavaScript does |
| String literals: `"loading"` | done | single or double quotes; a backslash escapes the next character |
| `true`, `false`, `null`, `undefined` | done | |
| `>`, `<`, `>=`, `<=` | done | |
| `!==`, `!=` | done | |
| `&&`, `\|\|`, `!` | done | short-circuit, as in JavaScript |
| `test ? then : otherwise`, nested | done | only the chosen branch is evaluated |
| Arrow functions: `t => t.done` | not planned | filter in a `computed` in the component instead |
| Unary minus: `-1` | done | negates its operand, which is a whole operand: `-count() * 2` is `(-count()) * 2` |
| Pipes: `value \| format(locale)` | done | the value is the first argument; lowest in precedence, left to right; inside a call's arguments, use parentheses |
| `$flow(f, g)`: a function that applies `f`, then `g` | done | built in, with no import; a member or an import with the name `$flow` is refused |

## `@let`

| Form | Meaning | Status |
|---|---|---|
| `@let name = expression;` | declares a value for the bindings after it; its name may not be a field or method of the component, a built-in, or a name declared around it (shadowing is refused at build time) | done |
| `@let pattern = expression;` | destructures the value with any `@case` pattern, and declares each name it binds: `@let { name, address: { city } } = user();`, `@let [first, ...rest] = items();`, `@let some(value) = maybeUser();`. When the value does not match the pattern, each name is `undefined` | done |
| `@let name;` with no value | declares a name to be set later | not planned |

A `@let` runs to its `;`, so its pattern's braces are not a block's. The `=` that ends the
pattern is the first one outside brackets and strings that is not part of `<=`, `>=`, `!==`
or `==`. A pattern must bind a name. The names follow the same rules as a plain `@let`'s
(no shadowing). The type check types each name from the value's type, as a `@case`'s names
are, and adds `undefined` when the pattern may not match a value of that type: after
`@let some(value) = maybeUser();`, `value` is `User | undefined`; after
`@let { name } = user();`, `name` is `string`.

## `@match`

A pattern is the template form of `match` from `@tinker/functional`. The box cases, `some`, `none`, `ok` and `error`, read a `Maybe` or an `Either` through it, and the other patterns extend it to any value: literals, types, objects, arrays, regexes and guards. A `@match` is one `match` with patterns for its cases.

```html
@match subject {
  @case pattern { ... }
  @case pattern when condition { ... }
  @default { ... }
}
```

| Form | Status |
|---|---|
| `@match subject { @case pattern { ... } }` | done |
| `@default { ... }`, shown when no case matched | done |
| `@match { @case _ when condition { ... } }`, with no subject, where each case is a condition | done |
| No default: the cases must match every value of the subject's type, or the type check fails | done |

### Exhaustiveness

A `@match` with a subject and no `@default` must have a case for every value its
subject's type allows. `npm run typecheck` proves it, and reports the cases left over:

```html
<!-- user(): { role: "admin"; name: string } | { role: "user"; name: string } -->
@match user() {
  @case { role: "admin", name } { ... }
}
<!-- error: Type '{ role: "user"; name: string; }' does not satisfy the constraint 'never'. -->
```

The check goes through the cases in order, and removes from the type what each case
surely matches:

- `_` and a bare name match everything; a literal its literal type; `string`, `number`,
  `boolean`, `object` and `function` their type; `present` everything but `null` and
  `undefined`; `falsy` the falsy values, and `truthy` the others, so the two cover any
  type in either order. A type cannot name a non-empty string, so after `falsy` the error
  shows what is left of `string` as `string & $Truthy` (and so for `number`, `bigint` and
  `unknown`).
- `some(p)`, `none`, `ok(p)` and `error(p)` match the cases of a `Maybe` or an `Either`
  whose value `p` covers, so `@case ok(n)` and `@case error(e)` cover an `Either`.
- `loading`, `failed(p)`, `empty` and `ready(p)` are the four cases of a `Resource`, so
  the four together cover one. A missing case is named in the error: `$Loading<R>`,
  `$Empty<R>`, `$Failed<R, E>` or `$Ready<R, T>`, where `R` is the resource's type, with
  what is left of its error or value. Each case is the resource type itself, marked by
  keys no pattern can name, so another pattern sees in a case what it sees at run time:
  `{ value }` covers every case (each resource has a `value` signal), and
  `{ error: absent }` covers none.
- An object pattern matches the objects that have each key it reads and none of its
  `absent` keys, field by field. An optional key is split into the objects that have it and
  those that do not, so `{ a }` and `{ a: absent }` cover `{ a?: number }`. A union inside a
  field is split by the cases: `{ role: "admin" | "user" }` is covered by
  `{ role: "admin" }` and `{ role: "user" }`.
- An array pattern does the same item by item, on tuples of its length. A tuple of several
  values is split the same way, so `[ok(a), ok(b)]`, `[error(e), _]` and `[_, error(e)]`
  cover a pair of `Either`s. An array of any length is split by length: `[]` and
  `[first, ...rest]` cover a `string[]`.
- An alternative matches what its options match, and `as` what its pattern matches.
- `not p` leaves only what `p` may match, so `not "a"` then `"a"` covers a string, and
  `!== 3` then `3` a number. The other order covers a union (`null` then `not null`), but
  not `string` or `number`, which a type cannot name less one value.
- Relations (`< 60`), ranges (`60..89`) and number literals take their interval out of the
  numbers, anywhere a number is: the subject, a field (`{ score: < 60 }`), an item, or the
  value of a `Maybe` or an `Either`. What is left of `number` is shown as a set of
  intervals: after `< 60`, `60..89` and `>= 90`, the error names `$Numbers<"(89, 90)">`,
  the numbers between 89 and 90 (`> 89` covers them). A union of number literals loses each
  literal an interval holds, so `..2` and `3` cover `1 | 2 | 3`. A bound that TypeScript
  writes with an exponent (`1e+21`, for a bound of 22 digits) makes no interval: that case
  covers no number. `NaN`, which no relation and no range matches, is in no interval, as
  TypeScript's `number` does not tell it apart: a `NaN` subject shows nothing.

A case with a `when` guard matches nothing here, as its guard may fail. A regex matches
nothing here either: what a regex matches is not analysed, so a regex case is followed by a
`string` case, a name or `_`. A subject of type `any` is not checked. A `@match` with no
subject, `@if`, `@with` and `@browser` are not checked: with no `@default`, `@else` or
block for a state, they show nothing when nothing matches. Templates are checked only by the type check: a template compiled at run time
shows nothing when no case matches.

### Patterns

| Pattern | Matches | Example | Status |
|---|---|---|---|
| Number | `===` that number | `@case 0` | done |
| String | `===` that text | `@case "loading"` | done |
| `true`, `false`, `null`, `undefined` | `===` that value | `@case null` | done |
| `truthy` | a truthy value | `@case truthy` | done |
| `falsy` | a falsy value: `0`, `""`, `null`, `undefined`, `false`, `NaN` | `@case falsy` | done |
| `_` | anything | `@case _ when a()` | done |
| Name | anything, bound to that name in the branch | `@case value` | done |
| `present` | anything except `null` and `undefined` | `@case present` | done |
| Object, by tag or shape | an object with those fields | `@case { tag: "ok", value }` | done |
| Object key absent | an object without that key | `@case { error: absent }` | done |
| Type check in an object | a field of a runtime type | `@case { id: number, name: string }` | done |
| Empty array | an empty list | `@case []` | done |
| Array, fixed length or with rest | a list of that shape | `@case [first, ...rest]` | done |
| Tuple | the same as the array of its items: `(a, b)` is `[a, b]`. One pattern in parentheses with no comma only groups it | `@case (x, y, z)` | done |
| Nested object | a field that is itself an object pattern | `@case { customer: { country: "FR" } }` | done |
| Alternatives | any of several patterns. Each option binds the same names (or none), and the names are bound from the option that matched | `@case "loading" \| "saving"`, `@case { status: "ok", value } \| { status: "cached", value }` | done |
| Range | a number from the smaller bound to the larger, both included. A bound may be left open: `18..` is 18 and above, `..100` is 100 and below | `@case 0..12`, `@case 18..` | done |
| `some(pattern)` | a `Maybe` with a value that matches the pattern; the value is bound by the names in it | `@case some(name)` | done |
| `none` | a `Maybe` with no value | `@case none` | done |
| `ok(pattern)` | an `Either` that is a Right whose value matches the pattern | `@case ok(n)` | done |
| `error(pattern)` | an `Either` that is a Left whose error matches the pattern | `@case error(message)` | done |
| `loading` | a resource whose state is `"loading"`, whatever else it holds | `@case loading` | done |
| `failed(pattern)` | a resource that is not loading and has an error matching the pattern. Bare `failed` is `failed(_)` | `@case failed(e)` | done |
| `empty` | a resource that is not loading, has no error, and that no load or write has supplied a value to | `@case empty` | done |
| `ready(pattern)` | a resource that is not loading, has no error, and has a supplied value matching the pattern. Bare `ready` is `ready(_)` | `@case ready({ name })` | done |
| `not` | anything the inner pattern does not match (it binds no names) | `@case not "guest"` | done |
| Regex, `/body/flags` | a string that the regex matches. Each named group `(?<name>…)` binds its text, or `undefined` when the group did not take part. Only strings match, and the `g` and `y` flags are refused | `@case /^\d+$/`, `@case /(?<id>\d+)/i` | done (named groups: see the issue tracker) |
| `pattern as name` | the pattern matches; the whole value is also bound to `name` (in the branch and in the guard). The alias covers the whole pattern, alternatives included, and may not repeat a name the pattern binds | `@case { id, name } as user` | done |

A regex starts only where a pattern can begin: after the start of the pattern, a bar,
an opening bracket, a comma, a colon or `not`. So a `/` in a `when` guard is still
division (`@case x when a / b > 1`).

A regex runs on every change detection while its case is tested, and the browser's regex
engine has no time limit. So a regex that repeats a group which already repeats, such as
`/^(a+)+$/`, is refused when the template is parsed: it can take exponential time on input
that almost matches. Write it so that each part repeats once (`/^a+$/`). The check is a
heuristic: a group that repeats something safe, such as `/^(a{2})+$/`, is refused too, and
the fix is the same. Other regexes are not checked.

An alias does not bind names inside `@map`'s `let` yet, and a `@case` without a
subject takes only `_`, so `_ as x` is refused there. See the [issue tracker](https://github.com/ducthang-vu/tinker/issues).

Type names (`number`, `string`, `boolean`, `object`, `function`, `undefined`)
and the resource cases (`loading`, `failed`, `empty`, `ready`) are reserved words
in patterns, so a field named `number` or `loading` cannot be bound by a bare name:
write `{ loading: l }` instead.

### Resources

A resource is matched by its state, in a fixed order: `loading` first, whatever the
resource holds; then `failed(e)`, when it has an error; then `empty`, while nothing has
supplied its value; then `ready(v)`. The subject is the resource itself, not a call:

```html
@match user {
  @case loading { <tk-spinner /> }
  @case failed(e) { <p>{{ e.message }}</p> }
  @case empty { <p>Nobody yet</p> }
  @case ready({ name }) { <p>Hi {{ name }}</p> }
}
```

The patterns read the resource's signals, so the case follows its state. They work
wherever patterns do: `@case [ready(u), ready(s)]` waits for two resources,
`@let ready(u) = user;` binds the value or `undefined`, and `{ profile: ready(p) }`
matches a resource in a field. An object counts as a resource when it has the
signals and methods of one (`state`, `value`, `error`, `sourced`, `set`, `reload`).

The short form for one resource is [`@with`](#with).

Class checks (`instanceof`) are not planned: a class name is not in the
template's scope. Our own types are matched by their `tag` instead.

### Guards

| Form | Meaning | Status |
|---|---|---|
| `@case pattern when condition` | the pattern matches, and the condition is truthy | done |
| `@case _ when condition` | the condition alone decides | done |

A guard is only tried after its pattern matched, so a binding it uses already
exists.

## `@if` and `@else`

`@if` is `@match` with truthiness. It has no separate mechanism.

| Form | Desugars to | Status |
|---|---|---|
| `@if (c) { A } @else { B }` | `@match c { @case truthy { A } @default { B } }` | done |
| `@if (a) { A } @else if (b) { B } @else { C }` | `@match { @case _ when a { A } @case _ when b { B } @default { C } }` | done |

## `@with`

`@with` is `@match` on a resource's state, with a block for each state. **Done.**

```html
@with (user) {
  @loading { <tk-spinner /> }
  @error (e) { <p>{{ e.message }}</p> }
  @empty { <p>Nobody yet</p> }
  @ready ({ name }) { <p>Hi {{ name }}</p> }
}
```

| Block | Desugars to |
|---|---|
| `@loading { A }` | `@case loading { A }` |
| `@error (p) { A }`, `@error { A }` | `@case failed(p) { A }`, `@case failed(_) { A }` |
| `@empty { A }` | `@case empty { A }` |
| `@ready (p) { A }`, `@ready { A }` | `@case ready(p) { A }`, `@case ready(_) { A }` |
| `@fetched (p) { A }`, `@written (p) { A }` | `@ready (p) { A }`, kept to the state `"fetched"` or `"written"` |

Each block is optional, and a state with no block shows nothing, as an `@if` with no
`@else`: `@with (user) { @loading { … } @error (e) { … } }` shows nothing once the
resource is ready. The blocks can come in any order, since the states exclude each other,
and each comes at most once. The pattern of `@error`, `@ready`, `@fetched` and `@written`
is any `@case` pattern, in parentheses, and binds its names with their types, as `@case` does.

`@fetched` and `@written` split `@ready` by how the value came: from a load, or from a
`set`. A `@with` has either `@ready`, or `@fetched` and `@written`, never both. A resource
that is `"idle"` while it keeps a value, after a load its loader skipped, is ready but
neither fetched nor written, so only `@ready` shows it.

Every block also reads two names, as a `@map` row reads `$index`:

| Name | Value | Type |
|---|---|---|
| `$value` | the resource's `value()`: the last success or write, or the default | the value's type |
| `$error` | the resource's `error()`: the last failure, or `undefined` | the error's type, or `undefined` |

So `@loading { <p class="dim">{{ $value.name }}</p> }` keeps the old value in view while
a reload runs. A `@with` inside another reads its own resource's names.

The subject must be a resource: the type check reports `@with (user())` when `user()`
returns the value instead of the resource, since none of the blocks would ever show.

The state words are blocks only inside a `@with`, and only
when a body follows them: in `help@error.io` the word is text.

## `@browser` and `@placeholder`

`@browser` is `@match` on where the template renders: its content in a browser, its
`@placeholder` on a server (see [Server rendering](server-rendering.md)). It takes no condition.
**Done.**

| Form | On a server | In a browser |
|---|---|---|
| `@browser { A } @placeholder { B }` | `B` | `A` |
| `@browser { A }` | nothing | `A` |

On a server, `A` is not built: its components are not created and its requests are not sent. As
the page hydrates, the browser renders `A` in place of the server's `B`, and the rest of the page
keeps the server's nodes. Without a server, `A` renders as any branch does.

## `@map` (the list block)

`@map` renders one row per item. It is named `@map` rather than `@for`.

| Form | Meaning | Status |
|---|---|---|
| `@map list(); let item { ... }` | one row per item, in order, the item named `item` | done |
| `$index`, `$first`, `$last`, `$even`, `$odd`, `$count` | per-row variables, always in scope, reserved | done |
| `@map list(); let item; track item.id { ... }` | the identity of each row; defaults to the index | done |
| `track { id, kind }` | identity by some fields, each compared with `===` | done |
| `@match list() { @case [] { ... } }` | shown when the list is empty | done |
| `let { id, title }` or `let [first, ...rest]` | destructures each item into names | done |

What the item binds (its name, or the names its pattern destructures) is a signal
per name, set on each update, so a row updates in place when its item changes, and
is recreated only when its identity leaves the list.

## Equality as sugar

| Form | Desugars to | Status |
|---|---|---|
| `@match v { @case 1 { A } }` | `@match { @case _ when v === 1 { A } }` | done |

## What to implement first

The steps were ordered so that each depended on the one before, and each was
testable on its own. All of them are done.

1. **Literals: strings, `true`, `false`, `null`, `undefined`.** Done.
2. **Comparison and logical operators: `> < >= <=`, `!== !=`, `&& || !`.** Done.
3. **Embedded views.** A `View` kind with no host element and no component, owned
   by an anchor, that a block creates and removes. This is the machinery `@if`,
   `@match` and `@map` all use. Done.
4. **`@match` with a subject, and the patterns `truthy`, `falsy`, literals and
   `_`, with `@default`.** Then `@if` and `@else` as sugar for it. Done.
5. **Guards with `when`, and the subject-less form.** Done. `@else if` is done too (it nests).
6. **`@map`**, with `track`, the `$` variables, destructuring, and the empty case. Done.
7. **Names and object patterns**, then arrays, then alternatives, `present`,
   ranges and `not`. Done.

## Relations and object patterns (as built)

| Pattern | Matches | Example | Status |
|---|---|---|---|
| Relation | the subject compared with a literal: `<`, `<=`, `>`, `>=`, `!==` | `@case >= 90` | done |
| Object | an object (not `null`) with each key, its value matching the key's pattern | `@case { status, index: number }` | done |
| Bound name | anything, bound to that name in the branch and in the case's guard | `status`, `m` | done |
| Type | a value of that `typeof` (`object` excludes `null`) | `number`, `string` | done |
| Nested object | an object pattern inside a field | `@case { user: { role: "admin" } }` | done |

A key must exist for its pattern to match, so `{ status }` fails on `{}`, and
passes on `{ status: undefined }`. `undefined` is a value, not a type.

## Lists in templates (rules for `@map`)

These rules hold for any list a template reads, and the `@map` block above follows them.

1. **A list is a value and is never mutated.** A change is a new list, set on
   its signal (`todos.set([...todos(), next])`). Changing a list in place
   (`push`, `splice`, `sort`) does not notify anything, because the signal still
   holds the same array, so the author gets stale rows. Mutating an item in place
   and setting the list again is the same bug: the item is the same reference, so
   its row is not updated. This is the rule of every signal, not of `@map` alone
   (see [change-detection.md](change-detection.md), rule 1): a development build
   warns when a signal is set to the array it already holds, and a read-only type
   (`signal<readonly Todo[]>`) refuses the change at build time.
2. **Equality is `===`.** A row's item changed when it is a different reference.
   Objects are not compared by content. An author who rebuilds equal objects
   causes their rows to update, which costs binding work but not wrong output.
3. **`track` decides identity, and defaults to the index.** `track` names what
   makes a row the same row across two lists. The default is the index. The
   author can write a value (`track item.id`), or the names of fields
   (`track { id, kind }`), which match when each named field is `===`. Because
   the list is immutable, a row at a position shows the current item at that
   position, so the default is safe for rows that hold no state of their own.
4. **Rows with state name their identity.** When a row holds state (a component
   with its own signals, a text field), or the list is reordered, the author
   writes `track`, so the view follows the item rather than its position.
5. **Identity decides which rows exist; content decides what changes.** The diff
   is a function of the previous and new identities: it says which rows to keep,
   move, create and remove. It does not decide content. The names an item binds
   are signals updated for every kept row, and a row's bindings notify only when
   the value is a different reference (rule 2). So a same-length list with
   different content updates the rows that changed.
6. **Implicit variables start with `$`.** Each row has these, without declaring
   them: `$index`, `$first`, `$last`, `$even`, `$odd`, and `$count`, the length
   of the list. The `$` keeps them apart from the author's own names, so a field
   called `index` is never shadowed. The author cannot declare a `$`-prefixed
   name with `let`, including inside a destructuring pattern.
