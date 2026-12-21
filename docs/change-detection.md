# Change detection: Tinker's design

This page is the design of how Tinker decides what to update. It is a Tinker
design, not Angular's. Where we differ from Angular, it's on purpose, and the
differences are listed below. Angular's model is the reference point, not the
standard. The design is kept consistent, so that it's easier to change later in
one place when we know more about its costs.

## The rules

1. **Signals are the only trigger.** A view is updated because a signal it read
   changed. Nothing else causes an update: no zone, no re-run after an event
   listener, no manual check. A signal changes only when it gets a new value, and
   for an object or an array that is a new reference: one changed in place
   (`push`, `sort`, a field) and set again is the same value, so nothing that reads
   the signal is told. Build a new one instead (`[...list, item]`,
   `{ ...todo, done: true }`), and type the state as read-only
   (`signal<readonly Todo[]>`) so TypeScript refuses the in-place change. In a
   development build, `set` warns, once per signal, when it gets the object it
   already holds.
2. **Each view has its own watch.** A view is a component's template, or an
   embedded view such as a branch of `@if` or a row of `@map`. Its watch runs
   that view's bindings, and tracks the signals they read, so it is the only
   thing that decides when the view is dirty.
3. **Only the watch of the view that reads a signal is scheduled.** A signal's
   change schedules the watches that read it, and nothing else.
4. **`@let` values are computed signals.** A `@let` is a computed signal in the
   template's scope. A view that reads it through an expression depends on the
   signals behind it, so it is scheduled when those change, without the parent
   passing anything down.
5. **Structure goes through the container.** Adding, moving and removing views
   (`@if` branches, `@map` rows, components created at runtime) is done by the
   container of the anchor that owns them. A view is removed when its owner is
   destroyed.
6. **Values are written only when they change.** A binding writes the DOM only
   when its value differs from the last one it wrote.
7. **Template functions see only their arguments.** A call such as
   `{{ format(price()) }}` runs untracked: the view depends on `price`, which the
   template reads, and not on any signal that `format` reads inside `call()`.
   Such a read never makes the view re-run, whether or not the function is
   memoised (`memoise: false` does not change it). Pass the signal's value in as
   an argument instead.
8. **An error breaks only its component.** When an update of a component's
   template, or of a block in it (an `@if` branch, a `@map` row), throws, the
   error is reported with `console.error`, naming the component, and is not
   thrown out of the tick. That component keeps what it last rendered, and the
   rest of the page keeps updating. It renders again when a signal it read before
   the error changes. This is the same rule as for a component that fails to be
   created: it is left out, and its parent goes on. An error in an effect is not
   a view's: it is still thrown by the tick.

## When the DOM is ready

Creating a component and rendering it are two steps:

1. **Create.** `bootstrap(type)`, and `createComponent(type)` on a container,
   create the component and its element. The constructor and the field
   initializers run here. The elements exist, but their bindings are not
   applied yet.
2. **First render.** The first render is queued for the next tick. The
   component's own effects run before its view in that tick (see "Order in a
   tick"), so an effect can set the state that the first render reads.

So right after `bootstrap` or `createComponent` returns:

- the text, attributes and classes of the component are not written yet;
- inputs can be bound before the first render, and a required input is read
  only by that render (the testing helpers bind inputs this way);
- a compile error in the template is still thrown at creation, since templates
  compile then.

Code that reads the DOM, or needs the component rendered, runs after the first
render, in an `AfterNextRender` hook:

```ts
@Component({ selector: "tk-search", template: `<input placeholder="Search">` })
class Search {
  private readonly host = inject(ElementRef);

  @AfterNextRender() focusInput(): void {
    this.host.nativeElement.querySelector("input")?.focus();
  }
}
```

Code in the constructor can't read the DOM in either case: nothing is rendered
yet there.

## When a tick runs

A tick is one pass of change detection (see "Order in a tick"). A write to a
signal asks for one, and when it runs depends on who asked.

- **An ordinary request** comes from an event, a timer, a fetch, or code after
  an `await`. The tick runs on the next animation frame or timer, whichever
  comes first. Writes made before then share one tick, even across several
  `await`s. The cost: the browser can paint once before the tick runs, so the
  page may show the old value for one frame (about 16 ms at 60 Hz).
- **A render's request** comes from a render, during it or in the microtask
  right after it: the `AfterNextRender` and `AfterEachRender` hooks, and code
  they start. The tick runs in a microtask, before the browser paints, so the
  page never shows a value that the render corrected.

  Writes made during a tick are already part of it: the tick runs rounds until
  nothing is queued, hooks included. The microtask case is for a write made
  just after the tick, such as a position set after `await Promise.resolve()`
  in a hook. The tooltip test in `render-hooks.test.ts` shows it.
- **An endless loop is capped.** Render requests that keep coming back in
  microtasks stop after 100 in a row, and the next one waits for the frame or
  timer like an ordinary request. The count starts again at each macrotask. So
  a render that keeps requesting itself cannot starve rendering.

Known limits:

- A write from a raw `requestAnimationFrame` or `ResizeObserver` callback in app
  code is an ordinary request, so the page may paint once with the old value.
- A write made several `await`s after a render is not in its microtask window,
  so it is an ordinary request too.
- Code that reads the DOM right after an `await` can see the value from before
  the last tick. Read it in an `AfterNextRender` hook, which runs after the
  render, or after the tick has run.

This replaces the rule that every tick runs in a microtask. That rule painted
no stale state, but it gave up batching: each `await` could cost a tick of its
own. The rule above keeps the batching for ordinary writes and keeps the
corrections of a render before the paint.

## Where a view lives

Every view sits in one of two places, and Tinker never adds an element of its
own to hold one:

1. **On an element the author wrote.** A component's view is on its host
   element, which is the element the author put in the page or in a template.
2. **After a comment.** An embedded view, or a view a container adds at runtime,
   sits after an anchor comment that the container owns. Its nodes are the
   top-level nodes it renders, in order, and they are moved and removed together.

So the framework never wraps a view in a `<div>` or any other element. A wrapper
would change CSS selectors (such as `ul > li`), make some HTML invalid (a `<div>`
directly in a `<ul>`), and affect layout, none of which the author asked for.

## Where we differ from Angular

| | Angular | Tinker |
|---|---|---|
| Watch per view | One reactive consumer per view, embedded views included | The same: one watch per view |
| Who schedules an embedded view | The parent's refresh visits its containers and refreshes their views | The embedded view's own watch is scheduled by its own signals |
| `@let` | A value set during the parent's refresh | A computed signal in the scope |
| Refresh order | The parent refreshes before its children | The same, for the views that are scheduled: see "Order in a tick" |
| Effects of a component | Run as part of the refresh of its view, before its template | The same place: after the view holding its element, before its own view and the views below |
| Dirty marking | Ancestors are marked for traversal | Not needed: each watch is scheduled by its own signals |
| Dependencies of a child | A child reads values from the parent, and the parent's refresh updates them | A child reads a `@let` and depends on the signals behind it |

The consequence of the last two rows: a child can be scheduled without the
parent running. Angular needs the parent to refresh the subtree, and Tinker
doesn't.

## Order in a tick

### One queue, one order

Every effect and every view that needs to run goes into one queue, the tick's
task queue. Each task has an order, a number, and a smaller order runs first. The
order comes from where the task sits in the view tree:

- **A view's depth** is how many views own it. A component's view is owned by the
  view holding its host element. An `@if` branch, a `@match` case or a `@map` row
  is owned by the view it is written in, and a component created through a
  `ViewContainerRef` by the view of the container. A root component's view has
  depth 0.
- **A view at depth `d`** has order `2d + 1`.
- **An effect of a component or a directive** belongs to its element. It runs
  after the view holding that element, which sets the element's inputs, and
  before the views below, which read what the effect writes. If that view has
  depth `d`, the effect has order `2d + 2`.
- **An effect of no view** (one a service creates, or a root component, whose
  element is in no view) has order 0: it runs before every view.

For example, in this tree a root component `App` shows a `tk-list`, whose
template has an `@if` branch holding a `tk-item`:

```mermaid
flowchart TD
  S["effects of services and of App<br/><b>order 0</b>"]
  A["App's view, depth 0<br/><b>order 1</b>"]
  LE["tk-list's effects<br/>(its element is in App's view)<br/><b>order 2</b>"]
  L["tk-list's view, depth 1<br/><b>order 3</b>"]
  B["the @if branch, depth 2<br/><b>order 5</b>"]
  IE["tk-item's effects<br/>(its element is in the branch)<br/><b>order 6</b>"]
  I["tk-item's view, depth 3<br/><b>order 7</b>"]
  S --> A --> LE --> L --> B --> IE --> I
```

Read from top to bottom, that's the order in which they run when they're all
queued. So a component's effects run before its own view, and therefore before
its first render too.

### Rounds

A tick runs in rounds until nothing is queued. A round takes everything queued
as one batch, sorted by order (tasks of the same order keep the order they were
queued in), and runs it. What the batch queues while it runs goes to the next
round, except when it comes before the rest of the batch: then the batch stops
there, and what it did not run waits for the next round too, which runs
everything in order again:

```mermaid
flowchart TD
  T([tick]) --> Q{anything queued?}
  Q -- yes --> B["take the queue as a batch,<br/>sorted by order"]
  B --> N{next task<br/>in the batch?}
  N -- yes --> O{"was a task with a smaller order<br/>queued during this batch?"}
  O -- no --> R[run it] --> N
  O -- yes --> W["put it, and the rest of the batch,<br/>back in the queue"]
  W --> G
  N -- none left --> G["count the round<br/>(the loop guard)"]
  G --> Q
  Q -- no --> H{"did views render, and are<br/>render hooks registered?"}
  H -- yes --> RH["run the render hooks"] --> Q
  H -- no --> D([settled])
```

So a task never runs while a task with a smaller order is still queued. A child
sees the inputs its parent sets in the same tick, and what its parent's effects
write, and renders once for them.

### An example

`Top` passes `level` to `Middle` as an input. `Middle` has an effect that writes
`derived = value * 10`. `Leaf`, in `Middle`'s template, shows `derived` and
`level`. Setting `level` to 2 queues `Top`'s view and `Leaf`'s view, the two
views that read it:

```mermaid
sequenceDiagram
  participant Q as task queue
  participant T as Top's view (1)
  participant E as Middle's effect (2)
  participant L as Leaf's view (5)
  Note over Q: queued: Top's view, Leaf's view
  Note over Q,L: round 1
  Q->>T: run (order 1)
  T-->>Q: sets Middle's input: queues Middle's effect (order 2)
  Note over Q: 2 comes before 5: the batch stops, Leaf waits
  Note over Q,L: round 2
  Q->>E: run (order 2)
  E-->>Q: writes derived: Leaf is queued already
  Q->>L: run (order 5): renders "20 at 2", once
```

Without the order, `Leaf` would render `"10 at 2"` first, with the `derived` of
before the change, and then render again.

### What runs out of order

Data flowing up the tree. When a view's update, or an effect it sets off, writes a
signal that a view above it reads, that view comes before it in the order but is
queued after it ran. That view then runs in a later round. If it had already
rendered in the tick, it renders a second time, and the page showed for a moment
a state that did not settle. The views below it that read what changed run again
too. The tick still settles: this is what the loop guard allows for.

In development mode, a view that renders twice in one tick is reported with
`DEV_WARNING`, once per component, naming it (a block such as an `@if` branch is
named after its component):

```text
ShowsLabel rendered twice in one tick: after it rendered, something that runs after it changed
a signal it reads, usually a view or an effect below it (data flowing up the view tree). See
"What runs out of order" in docs/change-detection.md.
```

The fix is to let the data flow down: compute the value above (a `computed`, or
an effect of the component that owns the state) and pass it down as an input,
instead of having a child write it back up. What the render hooks write is not
reported: the rounds after the hooks ran are a new pass, so a hook that measures
the page and writes a signal renders the views that read it again on purpose.

### The loop guard

A tick that does not settle is an endless loop: it throws
`ChangeDetectionLoopError` and drops the work still queued. Going down the tree
is not counted against it. A tick that passes an input down many levels takes a
round or two per level, and the count starts again each time a round starts at a
later order than any round before it in the tick. The tick is stopped after 100
rounds that start no later, or after 10,000 rounds in all, which only a tree that
keeps growing deeper (a component that keeps rendering itself) reaches.

## Why this design

- **Signals are already the only trigger in Tinker.** A parent-driven refresh
  would add a second way to schedule views, and a second source of truth for
  when a view is dirty.
- **The dependency is what the reader reads.** A child that reads `count` depends
  on whatever `count` depends on. Nothing has to be passed down, so the child's
  correctness doesn't depend on the parent's refresh.
- **One rule for every view.** Components, `@if` branches and `@map` rows all
  run the same way, so there's one path to test and one to change.

## What it costs

- **Each child's watch tracks the signals behind every `@let` it reads.** A
  change to a shared source can schedule several watches. That's the price of
  not passing changes down, and it grows with the number of `@let`s read.
- **A `@let` is evaluated once per change, and shared.** Its computed value is
  cached, so several readers in one run don't recompute it.
- **Watches are per view.** A large list means many watches, one for each item.
  `@map` with `track` keeps a row's view, and so its watch, while its identity is
  in the list.
- **A tick is synchronous, and its cost is the work it does.** One tick runs
  every queued task to the end, so a long tick blocks the page. The tick
  benchmark, `npm run bench:tick` (`scripts/tick-bench.mjs`), times one tick in
  headless Chromium, in a production build: the change detection's work for one change, DOM writes
  included, without style, layout or paint. Medians on one machine (a 4-core
  Xeon at 2.3 GHz), without and with a 4x CPU slowdown:

  | Scenario | 1x | 4x |
  |---|---|---|
  | One view with 1,000 text bindings, all changed | 0.8 ms | 2.4 ms |
  | A `@map` of 5,000 rows replaced by 5,000 new rows | 82 ms | 335 ms |
  | A `@map` of 2,000 component rows, every row's item changed | 31 ms | 182 ms |
  | The same with 1,000 rows, each component's effect turning its input into what it shows | 21 ms | 104 ms |
  | 90 nested components, each passing a new input to the next | 0.6 ms | 2.2 ms |

  A median moves by 10 to 25% from one run of the benchmark to the next, so only
  a larger difference counts. The time goes into creating and updating rows, and
  into the garbage those leave: profiled, the task queue itself is under 1% of a
  tick. Splitting the
  tick would spread that work out without reducing it, and would weaken the
  guarantee that a flush finishes the work written so far, so the tick stays
  synchronous. If it is too slow, the options are to make a row cheaper to create,
  or to yield.

## Known gaps

- **A scheduled view may run more than once in a tick.** Nothing merges the runs
  of one view when data flows up. Development mode reports it (see "What runs out
  of order").
- **An ordinary write can paint one frame late.** A paint can come between the
  write and its tick (see "When a tick runs"). The render's own corrections do not.
- **Costs are measured on one machine.** See "What it costs": headless
  Chromium, with a simulated CPU slowdown, not real low-end devices. The design is
  judged by consistency and simplicity first, and a change for speed is measured
  with `npm run bench:tick` first.

## What may change later

Any of these could change without changing the rules above, because they live
in the scheduler and the watch:

- merging runs of a view within one tick;
- batching the DOM writes of a view;
- skipping the watch of a view that no signal in its subtree changed.

A change that breaks rule 1, 2 or 5 is a change of design, and should be
written here first.
