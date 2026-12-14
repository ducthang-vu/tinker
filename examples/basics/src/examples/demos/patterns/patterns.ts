// @match with the pattern forms: a string or a set of strings, ranges and
// relations, `not`, `present`, an object with an absent key, bound names, and
// array patterns. Each button moves the value to the next one in its list.

import { signal } from "@tinker/core";
import { Left, match, None, Right, Some, type Either, type Maybe } from "@tinker/functional";
import { Component } from "@tinker/core";

type Status = "idle" | "loading" | "saving" | "failed";
type Outcome = { readonly value: number } | { readonly error: string };

const STATUSES: readonly Status[] = ["idle", "loading", "saving", "failed"];
const ITEM_SETS: readonly (readonly string[])[] = [[], ["apple"], ["apple", "pear", "plum"]];
const NAMES: readonly (string | null)[] = [null, "Ana", "Ben"];

/** The value after `current` in `values`, wrapping around. */
function next<T>(values: readonly T[], current: T): T {
  return values[(values.indexOf(current) + 1) % values.length]!;
}

@Component({
  selector: "tk-patterns",
  template: `
    <h2 i18n="@@demo.patterns.title">Patterns</h2>

    <h3 i18n="@@demo.patterns.alternatives">Alternatives, and not</h3>
    <p><button (click)="nextStatus()" i18n="@@demo.patterns.nextStatus">Next status</button> {{ status() }}</p>
    @match status() {
      @case "loading" | "saving" { <p i18n="@@demo.patterns.working">Working…</p> }
      @case not "idle" { <p i18n="@@demo.patterns.stopped">Stopped: {{ status() }}</p> }
      @default { <p i18n="@@demo.patterns.ready">Ready</p> }
    }

    <h3 i18n="@@demo.patterns.ranges">Ranges and relations</h3>
    <p><button (click)="nextScore()" i18n="@@demo.patterns.nextScore">Next score</button> {{ score() }}</p>
    @match score() {
      @case < 60 { <p i18n="@@demo.patterns.below">Below the pass mark</p> }
      @case 60..89 { <p i18n="@@demo.patterns.passed">Passed</p> }
      @case > 89 { <p i18n="@@demo.patterns.excellent">Excellent</p> }
    }

    <h3 i18n="@@demo.patterns.bound">Bound names, and an absent key</h3>
    <p><button (click)="toggleOutcome()" i18n="@@demo.patterns.toggleOutcome">Toggle outcome</button></p>
    @match outcome() {
      @case { value, error: absent } { <p i18n="@@demo.patterns.got">Got {{ value }}</p> }
      @case { error } { <p i18n="@@demo.patterns.failed">Failed: {{ error }}</p> }
    }

    <h3 i18n="@@demo.patterns.arrays">Array patterns</h3>
    <p><button (click)="nextItems()" i18n="@@demo.patterns.nextList">Next list</button></p>
    @match items() {
      @case [] { <p i18n="@@demo.patterns.noItems">No items</p> }
      @case [only] { <p i18n="@@demo.patterns.just">Just {{ only }}</p> }
      @case [first, ...rest] { <p i18n="@@demo.patterns.more">{{ first }}, and {{ rest.length }} more</p> }
    }

    <h3 i18n="@@demo.patterns.either">Maybe and Either</h3>
    <p><button (click)="toggleFound()" i18n="@@demo.patterns.toggleFound">Toggle found</button></p>
    @match found() {
      @case some(bound) { <p i18n="@@demo.patterns.found">Found {{ bound }}</p> }
      @case none { <p i18n="@@demo.patterns.nobody">Nobody found</p> }
    }
    <p><button (click)="toggleReply()" i18n="@@demo.patterns.toggleReply">Toggle reply</button></p>
    @match reply() {
      @case ok(n) { <p i18n="@@demo.patterns.reply">Reply {{ n }}</p> }
      @case error(message) { <p i18n="@@demo.patterns.failedReply">Failed: {{ message }}</p> }
    }

    <h3 i18n="@@demo.patterns.present">Present</h3>
    <p><button (click)="nextName()" i18n="@@demo.patterns.nextName">Next name</button></p>
    @match name() {
      @case present { <p i18n="@@demo.patterns.hello">Hello, {{ name() }}</p> }
      @default { <p i18n="@@demo.patterns.stranger">Hello, stranger</p> }
    }
  `,
})
export class Patterns {
  readonly status = signal<Status>("idle");
  readonly score = signal(42);
  readonly outcome = signal<Outcome>({ value: 42 });
  readonly items = signal<readonly string[]>(ITEM_SETS[0]!);
  readonly name = signal<string | null>(null);
  readonly found = signal<Maybe<string>>(Some.of("Ada"));
  readonly reply = signal<Either<number, string>>(Right.of(3));

  toggleFound(): void {
    this.found.update((found) => (match(found, {
      Some: () => true,
      None: () => false,
    })
      ? None.of()
      : Some.of("Grace")));
  }

  toggleReply(): void {
    this.reply.update((reply) => (match(reply, { Left: () => false, Right: () => true })
      ? Left.of("timeout")
      : Right.of(4)));
  }

  nextStatus(): void {
    this.status.set(next(STATUSES, this.status()));
  }

  nextScore(): void {
    this.score.update((score) => (score + 25) % 101);
  }

  toggleOutcome(): void {
    this.outcome.update((outcome) => ("value" in outcome ? { error: "timeout" } : { value: 42 }));
  }

  nextItems(): void {
    this.items.set(next(ITEM_SETS, this.items()));
  }

  nextName(): void {
    this.name.set(next(NAMES, this.name()));
  }
}
