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
2. **First render.** The first render is queued for the next tick. The effects
   of that tick settle before the views render, so an effect can set the state
   that the first render reads.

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
| Dirty marking | Ancestors are marked for traversal | Not needed: each watch is scheduled by its own signals |
| Dependencies of a child | A child reads values from the parent, and the parent's refresh updates them | A child reads a `@let` and depends on the signals behind it |

The consequence of the last two rows: a child can be scheduled without the
parent running. Angular needs the parent to refresh the subtree, and Tinker
doesn't.

## Order in a tick

A tick runs in rounds, until nothing is queued:

1. **Effects first, until they settle.** While an effect is queued, a round runs
   the effects. An effect that writes a signal another effect reads queues that
   one for the next round. No view renders until no effect is queued, so the
   views read the state the effects end with.
2. **Then the views, parents first.** A view's depth is how many views own it (a
   component's view is owned by the view holding its host element, an `@if`
   branch or a `@map` row by the view it is in). A round runs the shallowest
   queued views first. When an update queues a view shallower than the ones still
   waiting (a parent sets the input of a child that was not queued), the round
   stops there, and the next round runs the effects, then the views again,
   shallowest first.

So a view does not render while an effect, or a view above it, is still queued
in the tick: a child sees the inputs its parent sets in the same tick, and
renders once for them. The exception is data flowing up: when a view's update,
or an effect it sets off, writes a signal a view above it reads, that view runs
after it, and the child runs again if it reads what changed.

A tick that does not settle is an endless loop: it throws
`ChangeDetectionLoopError` and drops the work still queued. Going down the tree
is not counted against it: a tick that passes an input down many levels takes a
round or two per level, and the count starts again each time a round of views
starts deeper than any before it in the tick. The tick is stopped after 100
rounds that go no deeper, or after 10,000 rounds in all, which only a tree that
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
- **A tick is synchronous, and its cost is the DOM work.** One tick runs every
  queued view to the end, so a long tick blocks the page. Measured in jsdom, one
  flush takes 2.2 ms when 1,000 bindings change at once, and 71 ms when a
  `@map` of 5,000 rows is replaced, every row being new. The time goes into
  creating and removing rows, which a browser pays too, so splitting the tick
  would spread that work out without reducing it. Browser numbers are not
  measured yet. Until they are, the tick stays synchronous: yielding between
  rounds would weaken the guarantee that a flush finishes the work written so far.
  If a real browser is too slow, the options are to reuse rows whose track key
  is unchanged, or to yield.

## Known gaps

- **A scheduled view may run more than once in a tick.** Nothing merges the runs
  of one view when data flows up (see "Order in a tick").
- **Costs are measured only in jsdom.** See "What it costs". The design is
  judged by consistency and simplicity first. Browser benchmarks come before any
  change for speed.

## What may change later

Any of these could change without changing the rules above, because they live
in the scheduler and the watch:

- merging runs of a view within one tick;
- batching the DOM writes of a view;
- skipping the watch of a view that no signal in its subtree changed.

A change that breaks rule 1, 2 or 5 is a change of design, and should be
written here first.
