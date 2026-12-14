import { describe, expect, expectTypeOf, test } from "vitest";
import {
  at,
  compose,
  each,
  entry,
  follow,
  Iso,
  isEqual,
  type Maybe,
  None,
  path,
  present,
  prop,
  Some,
  some,
  type Traversal,
} from "@tinker/functional";
import fc from "fast-check";
import {
  computed,
  isSignal,
  type ReadonlySignal,
  type Signal,
  signal,
  SignalWriteError,
  SIGNAL,
  type SignalTag,
  watch,
  type WatchScheduler,
} from "../signals/index.ts";
import { focus, type FocusedParts, type FocusedSignal } from "./focus.ts";

interface Address {
  readonly city: string;
  readonly zip: string;
}
interface User {
  readonly name: string;
  readonly address: Address;
}
interface Line {
  readonly id: number;
  readonly qty: number;
}
interface Order {
  readonly lines: readonly Line[];
}

const ada = (): User => ({ name: "Ada", address: { city: "Paris", zip: "75001" } });
const address = prop<User>()("address");
const city = compose(address, prop<Address>()("city"));
const zip = compose(address, prop<Address>()("zip"));
const line2 = compose(prop<Order>()("lines"), at<Line>(1));

/** A computed that reads `read`, and counts how many times it ran. */
const counted = <T>(read: () => T): { readonly value: ReadonlySignal<T>; runs(): number } => {
  let runs = 0;
  const value = computed(() => {
    runs++;
    return read();
  });
  return { value, runs: () => runs };
};

describe("focus on a Lens", () => {
  test("reads the part, and is a writable signal", () => {
    const user = signal(ada());
    const userCity = focus(user, city);
    expectTypeOf(userCity)
      .toEqualTypeOf<Signal<string>>();
    expect(userCity())
      .toBe("Paris");
    expect(isSignal(userCity))
      .toBe(true);
  });

  test("set writes the source, copying only the path to the part", () => {
    const user = signal(ada());
    const before = user();
    focus(user, city)
      .set("Rome");
    expect(user())
      .toEqual({ name: "Ada", address: { city: "Rome", zip: "75001" } });
    expect(before.address.city)
      .toBe("Paris");
    expect(user().address)
      .not.toBe(before.address);
  });

  test("update sets the part computed from the current one", () => {
    const user = signal(ada());
    const name = focus(user, prop<User>()("name"));
    name.update((n) => n.toUpperCase());
    expect(user().name)
      .toBe("ADA");
  });

  test("follows the source when the source is set", () => {
    const user = signal(ada());
    const userCity = focus(user, city);
    user.set({ ...ada(), address: { city: "Oslo", zip: "0150" } });
    expect(userCity())
      .toBe("Oslo");
  });

  test("a change to another part does not notify a reader of this part", () => {
    const user = signal(ada());
    const reader = counted(focus(user, city));
    expect(reader.value())
      .toBe("Paris");
    focus(user, zip)
      .set("75002");
    focus(user, prop<User>()("name"))
      .set("Eve");
    expect(reader.value())
      .toBe("Paris");
    expect(reader.runs())
      .toBe(1);
  });

  test("setting the value the part holds leaves the source as it is", () => {
    const user = signal(ada());
    const before = user();
    const reader = counted(user);
    reader.value();
    focus(user, city)
      .set("Paris");
    focus(user, city)
      .update((c) => c);
    expect(user())
      .toBe(before);
    reader.value();
    expect(reader.runs())
      .toBe(1);
  });

  test("a watch on the focus runs again only when the part changes", () => {
    const sync: WatchScheduler = { schedule: (task) => task.run() };
    const user = signal(ada());
    const userCity = focus(user, city);
    const seen: string[] = [];
    const watching = watch(() => {
      seen.push(userCity());
    }, sync);
    focus(user, zip)
      .set("75002");
    userCity.set("Rome");
    watching.destroy();
    expect(seen)
      .toEqual(["Paris", "Rome"]);
  });

  test("a focus of a focus is the focus of the composed optic", () => {
    const user = signal(ada());
    const userAddress = focus(user, address);
    const userCity = focus(userAddress, prop<Address>()("city"));
    userCity.set("Rome");
    expect(user().address.city)
      .toBe("Rome");
    expect(focus(user, city)())
      .toBe("Rome");
  });

  test("two focuses on the same part always agree", () => {
    const user = signal(ada());
    const first = focus(user, city);
    const second = focus(user, city);
    first.set("Rome");
    expect(second())
      .toBe("Rome");
  });

  test("asReadonly reads the part and cannot write", () => {
    const user = signal(ada());
    const userCity = focus(user, city);
    const view = userCity.asReadonly();
    expectTypeOf(view)
      .toEqualTypeOf<ReadonlySignal<string>>();
    expect(view())
      .toBe("Paris");
    expect("set" in view)
      .toBe(false);
    expect(isSignal(view))
      .toBe(true);
  });

  test("shares its tag with its read-only view", () => {
    const userCity = focus(signal(ada()), city);
    const tag = (s: ReadonlySignal<unknown>): SignalTag =>
      (s as unknown as { readonly [SIGNAL]: SignalTag })[SIGNAL];
    expect(tag(userCity).id)
      .toBe(tag(userCity.asReadonly()).id);
  });

  test("writing it inside a computed throws, as for any signal", () => {
    const user = signal(ada());
    const userCity = focus(user, city);
    expect(() => computed(() => userCity.set("Rome"))())
      .toThrow(SignalWriteError);
    expect(user().address.city)
      .toBe("Paris");
  });
});

describe("focus on an Iso", () => {
  const cents = Iso.of((euros: number) => Math.round(euros * 100), (c: number) => c / 100);
  const floor = Iso.of((x: number) => ({ floor: Math.floor(x) }), (b: { readonly floor: number }) =>
    b.floor);

  test("reads and writes through the conversion", () => {
    const price = signal(1.5);
    const priceInCents = focus(price, cents);
    expectTypeOf(priceInCents)
      .toEqualTypeOf<Signal<number>>();
    expect(priceInCents())
      .toBe(150);
    priceInCents.set(275);
    expect(price())
      .toBe(2.75);
    priceInCents.update((c) => c + 25);
    expect(price())
      .toBe(3);
  });

  test("setting the part it holds leaves the source as it is", () => {
    const price = signal(1.5);
    const reader = counted(price);
    reader.value();
    focus(price, cents)
      .set(150);
    reader.value();
    expect(reader.runs())
      .toBe(1);
  });

  test("compares the parts with Object.is by default, so a new object notifies", () => {
    const source = signal(1.2);
    const floored = focus(source, floor);
    const reader = counted(() => floored());
    reader.value();
    source.set(1.7);
    reader.value();
    expect(reader.runs())
      .toBe(2);
  });

  test("compares the parts with the equal given, so an equal new object notifies no one", () => {
    const source = signal(1.2);
    const floored = focus(source, floor, (a, b) => a.floor === b.floor);
    const reader = counted(() => floored());
    reader.value();
    source.set(1.7);
    reader.value();
    expect(reader.runs())
      .toBe(1);
    expect(floored())
      .toEqual({ floor: 1 });
  });
});

describe("focus on an Optional", () => {
  const order = (): Order => ({ lines: [{ id: 1, qty: 1 }, { id: 2, qty: 5 }] });

  test("with an equal, two missing parts and two equal parts notify no one", () => {
    const source = signal<Order>(order());
    const line = focus(source, line2, (a, b) => a.qty === b.qty);
    const reader = counted(() => line());
    reader.value();
    source.set({ lines: [{ id: 1, qty: 1 }] });
    reader.value();
    expect(reader.runs())
      .toBe(2);
    source.set({ lines: [] });
    reader.value();
    expect(reader.runs())
      .toBe(2);
    source.set({ lines: [{ id: 1, qty: 1 }, { id: 2, qty: 5 }] });
    reader.value();
    expect(reader.runs())
      .toBe(3);
    source.set({ lines: [{ id: 1, qty: 1 }, { id: 2, qty: 5 }] });
    reader.value();
    expect(reader.runs())
      .toBe(3);
  });

  test("reads Some(part), and is a writable signal", () => {
    const source = signal(order());
    const line = focus(source, line2);
    expectTypeOf(line)
      .toEqualTypeOf<FocusedSignal<Line>>();
    expectTypeOf(line())
      .toEqualTypeOf<Maybe<Line>>();
    expect(isEqual(line(), Some.of(source().lines[1])))
      .toBe(true);
    expect(isSignal(line))
      .toBe(true);
  });

  test("set and update change the part, and share the other items", () => {
    const source = signal(order());
    const first = source().lines[0];
    const line = focus(source, line2);
    line.update((l) => ({ ...l, qty: l.qty + 1 }));
    expect(source().lines[1])
      .toEqual({ id: 2, qty: 6 });
    line.set({ id: 2, qty: 9 });
    expect(source().lines[1])
      .toEqual({ id: 2, qty: 9 });
    expect(source().lines[0])
      .toBe(first);
  });

  test("reads None once the part is removed, and writing it does nothing", () => {
    const source = signal(order());
    const line = focus(source, line2);
    source.update((o) => ({ lines: o.lines.filter((l) => l.id !== 2) }));
    expect(isEqual(line(), None.of()))
      .toBe(true);
    const before = source();
    line.set({ id: 2, qty: 1 });
    line.update((l) => ({ ...l, qty: 1 }));
    expect(source())
      .toBe(before);
  });

  test("a part that stays missing notifies no one", () => {
    const source = signal<readonly string[]>([]);
    const reader = counted(focus(source, at<string>(0)));
    reader.value();
    source.set([]);
    reader.value();
    expect(reader.runs())
      .toBe(1);
  });

  test("an unchanged part notifies no one when another item changes", () => {
    const source = signal(order());
    const reader = counted(focus(source, line2));
    reader.value();
    focus(source, compose(prop<Order>()("lines"), at<Line>(0)))
      .update((l) => ({ ...l, qty: 7 }));
    reader.value();
    expect(reader.runs())
      .toBe(1);
  });

  test("asReadonly reads the part and cannot write", () => {
    const line = focus(signal(order()), line2);
    const view = line.asReadonly();
    expectTypeOf(view)
      .toEqualTypeOf<ReadonlySignal<Maybe<Line>>>();
    expect(isEqual(view(), line()))
      .toBe(true);
    expect("set" in view)
      .toBe(false);
  });
});

describe("focus on a path", () => {
  const p = path<User>();

  test("a path of keys gives a Signal, like its Lens", () => {
    const user = signal(ada());
    const userCity = focus(user, p.address.city);
    expectTypeOf(userCity)
      .toEqualTypeOf<Signal<string>>();
    userCity.set("Rome");
    expect(user().address.city)
      .toBe("Rome");
  });

  test("a path through an Optional gives a FocusedSignal, like its Optional", () => {
    const source = signal<Order>({ lines: [{ id: 2, qty: 5 }] });
    const qty = focus(source, follow(path<Order>().lines, at<Line>(0)).qty);
    expectTypeOf(qty)
      .toEqualTypeOf<FocusedSignal<number>>();
    qty.update((n) => n + 1);
    expect(source().lines[0]!.qty)
      .toBe(6);
  });

  test("present reads None while the value is missing", () => {
    interface Person {
      readonly spouse: { readonly name: string } | null;
    }
    const person = signal<Person>({ spouse: null });
    const spouseName = focus(person, present(path<Person>().spouse).name);
    expect(isEqual(spouseName(), None.of()))
      .toBe(true);
    person.set({ spouse: { name: "Bo" } });
    expect(isEqual(spouseName(), Some.of("Bo")))
      .toBe(true);
  });
});

describe("focus of a focus", () => {
  const order = (): Order => ({ lines: [{ id: 1, qty: 1 }, { id: 2, qty: 5 }] });
  const qty = prop<Line>()("qty");

  test("a focus on a part of an Optional's part is a FocusedSignal, typed by the new part", () => {
    const source = signal(order());
    const line = focus(source, line2);
    const count = focus(line, qty);
    expectTypeOf(count)
      .toEqualTypeOf<FocusedSignal<number>>();
    expectTypeOf(count())
      .toEqualTypeOf<Maybe<number>>();
    expect(isEqual(count(), Some.of(5)))
      .toBe(true);
  });

  test("reads and writes the part through the outer focus, and leaves the other items alone", () => {
    const source = signal(order());
    const first = source().lines[0];
    const count = focus(focus(source, line2), qty);
    count.set(9);
    expect(source().lines[1])
      .toEqual({ id: 2, qty: 9 });
    expect(source().lines[0])
      .toBe(first);
    count.update((n) => n + 1);
    expect(source().lines[1])
      .toEqual({ id: 2, qty: 10 });
  });

  test("reads None once the outer part is removed, and writing it does nothing", () => {
    const source = signal(order());
    const count = focus(focus(source, line2), qty);
    source.set({ lines: [{ id: 1, qty: 1 }] });
    expect(isEqual(count(), None.of()))
      .toBe(true);
    const before = source();
    count.set(7);
    expect(source())
      .toBe(before);
  });

  test("takes a path as its optic", () => {
    const source = signal(order());
    const count = focus(focus(source, line2), path<Line>().qty);
    expect(isEqual(count(), Some.of(5)))
      .toBe(true);
    count.set(6);
    expect(source().lines[1])
      .toEqual({ id: 2, qty: 6 });
  });

  test("a part that stays missing notifies no one", () => {
    const source = signal(order());
    const reader = counted(focus(focus(source, line2), qty));
    source.set({ lines: [{ id: 1, qty: 1 }] });
    reader.value();
    source.set({ lines: [{ id: 1, qty: 2 }] });
    reader.value();
    expect(reader.runs())
      .toBe(1);
  });
});

describe("focus on an entry of a Map", () => {
  interface Basket {
    readonly lines: ReadonlyMap<number, Line>;
  }
  const entryOf2 = compose(prop<Basket>()("lines"), entry<number, Line>(2));
  const basket = (): Basket => ({
    lines: new Map([[1, { id: 1, qty: 1 }], [2, { id: 2, qty: 5 }]]),
  });

  test("follows its key when the entries move", () => {
    const source = signal(basket());
    const line = focus(source, entryOf2);
    source.set({ lines: new Map([[2, { id: 2, qty: 5 }], [1, { id: 1, qty: 1 }]]) });
    line.update((l) => ({ ...l, qty: 0 }));
    expect(source().lines.get(2))
      .toEqual({ id: 2, qty: 0 });
    expect(source().lines.get(1))
      .toEqual({ id: 1, qty: 1 });
  });

  test("an outer focus follows the key too", () => {
    const source = signal(basket());
    const count = focus(focus(source, entryOf2), prop<Line>()("qty"));
    source.set({ lines: new Map([[2, { id: 2, qty: 5 }], [1, { id: 1, qty: 1 }]]) });
    count.set(8);
    expect(source().lines.get(2))
      .toEqual({ id: 2, qty: 8 });
  });
});

describe("focus on a Prism", () => {
  test("reads the case as a FocusedSignal, and writes the part when the case is there", () => {
    const value = signal<Maybe<number>>(Some.of(1));
    const part = focus(value, some<number>());
    expectTypeOf(part)
      .toEqualTypeOf<FocusedSignal<number>>();
    expect(isEqual(part(), Some.of(1)))
      .toBe(true);
    part.set(2);
    expect(isEqual(value(), Some.of(2)))
      .toBe(true);
    part.update((n) => n + 1);
    expect(isEqual(value(), Some.of(3)))
      .toBe(true);
  });

  test("does nothing when the source is another case, and never switches it", () => {
    const value = signal<Maybe<number>>(None.of());
    const before = value();
    const part = focus(value, some<number>());
    expect(isEqual(part(), None.of()))
      .toBe(true);
    part.set(5);
    part.update((n) => n * 2);
    expect(value())
      .toBe(before);
  });

  test("a focus of a Prism's part follows the outer focus, and is missing with it", () => {
    const source = signal<Maybe<Maybe<number>>>(Some.of(Some.of(4)));
    const outer = focus(source, some<Maybe<number>>());
    const inner = focus(outer, some<number>());
    expect(isEqual(inner(), Some.of(4)))
      .toBe(true);
    source.set(None.of());
    expect(isEqual(inner(), None.of()))
      .toBe(true);
    inner.set(9);
    expect(source())
      .toEqual(None.of());
  });
});

describe("focus on a Traversal", () => {
  const order = (): Order => ({ lines: [{ id: 1, qty: 1 }, { id: 2, qty: 5 }] });
  const items = compose(prop<Order>()("lines"), each<Line>());

  test("reads the parts in order, and writes each one through the source", () => {
    const source = signal(order());
    const lines = focus(source, items);
    expectTypeOf(lines)
      .toEqualTypeOf<FocusedParts<Line>>();
    expect(lines())
      .toEqual(order().lines);
    lines.update((l) => ({ ...l, qty: l.qty + 1 }));
    expect(source().lines)
      .toEqual([{ id: 1, qty: 2 }, { id: 2, qty: 6 }]);
    lines.set({ id: 9, qty: 0 });
    expect(source().lines)
      .toEqual([{ id: 9, qty: 0 }, { id: 9, qty: 0 }]);
  });

  test("a key after each lists that key of every part, and sets it in all of them", () => {
    const source = signal(order());
    const qty = focus(source, compose(items, prop<Line>()("qty")));
    expect(qty())
      .toEqual([1, 5]);
    qty.set(0);
    expect(source().lines.map((l) => l.qty))
      .toEqual([0, 0]);
  });

  test("a path through each is the same focus", () => {
    const source = signal(order());
    const qty = focus(source, follow(path<Order>().lines, each<Line>()).qty);
    expectTypeOf(qty)
      .toEqualTypeOf<FocusedParts<number>>();
    qty.set(3);
    expect(source().lines.map((l) => l.qty))
      .toEqual([3, 3]);
  });

  test("reads nothing for a whole with no parts, and writes nothing", () => {
    const source = signal<Order>({ lines: [] });
    const lines = focus(source, items);
    expect(lines())
      .toEqual([]);
    const before = source();
    lines.set({ id: 1, qty: 1 });
    lines.update((l) => l);
    expect(source())
      .toBe(before);
  });

  test("writing the parts it already holds changes nothing, and notifies no reader", () => {
    const source = signal(order());
    const before = source();
    const lines = focus(source, items);
    const reader = counted(() => lines());
    reader.value();
    lines.update((l) => l);
    source.set(order());
    reader.value();
    expect(source())
      .not.toBe(before);
    expect(reader.runs())
      .toBe(1);
  });

  test("under a focus that may be missing, reads nothing and writes nothing while it is missing", () => {
    const source = signal<Maybe<Order>>(Some.of(order()));
    const outer = focus(source, some<Order>());
    const lines = focus(outer, items);
    expectTypeOf(lines)
      .toEqualTypeOf<FocusedParts<Line>>();
    expect(lines())
      .toEqual(order().lines);
    source.set(None.of());
    expect(lines())
      .toEqual([]);
    lines.set({ id: 9, qty: 9 });
    expect(isEqual(source(), None.of()))
      .toBe(true);
    source.set(Some.of(order()));
    lines.update((l) => ({ ...l, qty: 0 }));
    expect(lines()
      .map((l) => l.qty))
      .toEqual([0, 0]);
  });

  test("takes a Traversal held in a variable, typed as one", () => {
    const traversal: Traversal<Order, Line> = items;
    const lines = focus(signal(order()), traversal);
    expect(lines())
      .toEqual(order().lines);
  });
});

describe("focus agrees with its optic, property-based", () => {
  const SEED = { seed: 2026, numRuns: 200 };
  const arbLines = fc.array(
    fc.record({ id: fc.integer(), qty: fc.integer() }),
    { maxLength: 6 },
  );
  const arbMaybe = fc.oneof(
    fc.integer()
      .map((n) => Some.of(n)),
    fc.constant(None.of<number>()),
  );

  test("a Traversal focus writes the same whole as the Traversal's own modify", () => {
    const traversal = compose(prop<Order>()("lines"), each<Line>());
    fc.assert(
      fc.property(arbLines, fc.integer(), (lines, qty) => {
        const before: Order = { lines };
        const source = signal(before);
        const parts = focus(source, traversal);
        parts.update((l) => ({ ...l, qty }));
        expect(source())
          .toEqual(traversal.modify((l) => ({ ...l, qty }), before));
        expect(parts())
          .toEqual(traversal.toArray(source()));
      }),
      SEED,
    );
  });

  test("a Prism focus writes the same whole as its Optional's set, in either case", () => {
    const optional = some<number>()
      .toOptional();
    fc.assert(
      fc.property(arbMaybe, fc.integer(), (value, next) => {
        const source = signal<Maybe<number>>(value);
        const part = focus(source, some<number>());
        part.set(next);
        expect(isEqual(source(), optional.set(next, value)))
          .toBe(true);
        expect(isEqual(part(), optional.preview(source())))
          .toBe(true);
      }),
      SEED,
    );
  });
});
