// Tinker's own template parser. It reads the markup of a template without a DOM,
// so it runs in Node as well as in the browser (the build step that compiles
// templates needs that).
//
// For a well-formed template it gives the tree the browser's HTML parser gave.
// Where the browser guesses, this parser reports an error, or keeps what was written:
// - Names keep their case: `[ariaLabel]` stays `[ariaLabel]`.
// - Any element can be closed by `/>`, not only the HTML void elements (`<input>`,
//   `<br>`, ...), which need no closing tag.
// - Nothing is closed implicitly: `<p>` inside `<p>`, or a missing `</li>`, is an
//   error. A duplicate attribute is an error too, not silently dropped.
// - Text between `{{` and `}}` is not read as markup, so an expression can hold `<`.
//
// Errors are TemplateSyntaxError, with the line and column where the problem starts.
// The scanner is a parser over its state: each step reads a value and returns the state
// after it (the position, the elements open, the errors found so far). A failed step
// returns its error and the state where it stopped. The parser goes on after an error
// (parseAll returns them all), and parse returns the first one as a Left.
// Parsers run on a trampoline (see Bounce): a parser never calls another one directly,
// so the depth of the nesting in the source does not grow the call stack.
// Each element and text node carries its span, the offsets it covers in the source.
// Known limits (see the issue tracker): only a few named entities are decoded, and
// `script` and `style` are read as raw text.
// Comments are dropped.

import {
  CHAIN,
  KIND,
  Left,
  map,
  MAP,
  match,
  Right,
  valueOrThrow,
  type Either,
  type Kind1,
} from "@tinker/functional";
import type { AttributeNode, ElementNode, TemplateNode, TextNode } from "./ast.ts";
import { decodeReferences } from "./entities.ts";
import { blockBodyBrace } from "./blocks.ts";
import type { TemplateParser } from "./parser.ts";

/** A template that does not follow the syntax. `line` and `column` are 1-based. */
export class TemplateSyntaxError extends Error {
  readonly line: number;
  readonly column: number;
  /** The problem, without its place: `message` is `line:column: reason`. */
  readonly reason: string;

  constructor(reason: string, line: number, column: number) {
    super(`${line}:${column}: ${reason}`);
    this.name = "TemplateSyntaxError";
    this.line = line;
    this.column = column;
    this.reason = reason;
  }
}

/** The errors of a template as one error: the first one's place, and every problem in it. */
export function combineSyntaxErrors(errors: readonly TemplateSyntaxError[]): TemplateSyntaxError {
  const [first] = errors;
  if (errors.length === 1) {
    return first!;
  }
  const reason = errors.map((error) => `${error.reason} (at ${error.line}:${error.column})`)
    .join("; ");
  return new TemplateSyntaxError(reason, first!.line, first!.column);
}

/** Reads template source into Tinker's syntax tree (ast.ts). */
export class TinkerTemplateParser implements TemplateParser {
  /** The tree, or the first TemplateSyntaxError of the source. */
  parse(source: string): Either<readonly TemplateNode[], TemplateSyntaxError> {
    const { nodes, errors } = this.parseAll(source);
    return errors.length > 0
      ? Left.of<TemplateSyntaxError, readonly TemplateNode[]>(errors[0]!)
      : Right.of<readonly TemplateNode[], TemplateSyntaxError>(nodes);
  }

  /**
   * The tree and every error of the source. The parser goes on after an error, so a
   * template with several problems reports them all; the tree has what it could read.
   */
  parseAll(source: string): {
    nodes: readonly TemplateNode[];
    errors: readonly TemplateSyntaxError[];
  } {
    return new Scanner(source)
      .scan();
  }
}

const VOID_ELEMENTS = new Set([
  "area", "base", "br", "col", "embed", "hr", "img", "input",
  "link", "meta", "source", "track", "wbr",
]);
/** Elements whose content is text, not markup, up to their closing tag. */
const RAW_TEXT_ELEMENTS = new Set(["script", "style"]);
/** Elements whose content is text with references decoded, not markup, up to their closing tag. */
const ESCAPABLE_RAW_TEXT_ELEMENTS = new Set(["textarea", "title"]);

const TAG_NAME = /[A-Za-z][\w:.-]*/y;
const ATTRIBUTE_NAME = /[^\s"'<>/=]+/y;
const UNQUOTED_VALUE = /[^\s"'<>=`]+/y;
const SPACES = /\s*/y;
/** Where text stops: a comment, a tag, a closing tag or a declaration. */
const MARKUP = /<[A-Za-z/!]/y;
const ELEMENT_START = /<[A-Za-z]/y;

/** The elements open, innermost first. Each one shares the rest, so opening one copies nothing. */
type OpenElements = OpenElement | undefined;

interface OpenElement {
  readonly name: string;
  readonly outer: OpenElements;
}

/** The errors found, latest first. Each one shares the rest, so finding one copies nothing. */
type FoundErrors = FoundError | undefined;

interface FoundError {
  readonly error: TemplateSyntaxError;
  readonly earlier: FoundErrors;
}

/** The scanner's state: where it is, which elements are open, and the errors found so far. */
interface State {
  readonly pos: number;
  readonly open: OpenElements;
  readonly found: FoundErrors;
}

/** A step that succeeded: its value, and the state after it. */
interface Done<A> {
  readonly value: A;
  readonly state: State;
}

/** A step that failed: its error, and the state where it stopped. */
interface Failure {
  readonly error: TemplateSyntaxError;
  readonly state: State;
}

/**
 * The outcome of a step from a state: a Right with what it read, or a Left with its failure.
 * The state is the value of the monad (see Parser), and the failure keeps the state it stopped in.
 */
type Step<A> = Either<Done<A>, Failure>;

/**
 * The rest of a parser's work, as a trampoline. A parser returns a Bounce instead of running
 * the next step itself, so nothing nests in the call stack:
 * - `land` is a finished value;
 * - `jump` is work still to do, as a function;
 * - `bind` is a bounce to run first, and then the function that takes its value.
 * `trampoline` runs them in a loop, and keeps the functions waiting for a value on a stack of
 * its own (the heap), so the depth of a parse is not limited by the call stack.
 */
interface Land<A> {
  readonly kind: "land";
  readonly value: A;
}

interface Jump<A> {
  readonly kind: "jump";
  readonly next: () => Bounce<A>;
}

interface Bind<A> {
  readonly kind: "bind";
  readonly first: Bounce<unknown>;
  /** What to do with the value `first` lands on. Its type is `bind`'s, erased here. */
  readonly after: (value: unknown) => Bounce<A>;
}

type Bounce<A> = Land<A> | Jump<A> | Bind<A>;

const land = <A>(value: A): Bounce<A> => ({ kind: "land", value });

const jump = <A>(next: () => Bounce<A>): Bounce<A> => ({ kind: "jump", next });

/** The bounce that runs `first`, and then `k` on the value it lands on. */
function bind<A, B>(first: Bounce<A>, k: (value: A) => Bounce<B>): Bounce<B> {
  return { kind: "bind", first, after: (value) => k(value as A) };
}

/** Runs `bounce` to its landing value, with the waiting functions on a stack of its own. */
function trampoline<A>(bounce: Bounce<A>): A {
  const waiting: Array<(value: unknown) => Bounce<unknown>> = [];
  let current: Bounce<unknown> = bounce;
  for (;;) {
    if (current.kind === "bind") {
      waiting.push(current.after);
      current = current.first;
    } else if (current.kind === "jump") {
      current = current.next();
    } else {
      const after = waiting.pop();
      if (after === undefined) {
        return current.value as A;
      }
      current = after(current.value);
    }
  }
}

const ok = <A>(value: A, state: State): Step<A> => Right.of<Done<A>, Failure>({ value, state });

const err = (error: TemplateSyntaxError, state: State): Step<never> =>
  Left.of<Failure, Done<never>>({ error, state });

const fail = <A>(failure: Failure): Step<A> => Left.of<Failure, Done<A>>(failure);

/**
 * The error of a stop (see Scanner.stop). `many` never reports it, so it is one value, with no
 * place: a place costs a scan of the source, and a stop happens at the end of every element.
 */
const NO_MORE_ITEMS = new TemplateSyntaxError("no more items", 0, 0);

/** The witness of Parser: a parser over the template's state, holding its value. */
interface ParserK extends Kind1 {
  /** A parser of the argument. */
  readonly type: Parser<this["arg"]>;
}

/**
 * A parser: a function from the state to a bounce of its step. It is a monad over the state, so
 * `map` and `flatMap` from `@tinker/functional` thread the state through and stop at a failure.
 */
class Parser<A> {
  declare readonly [KIND]: ParserK;

  constructor(readonly run: (state: State) => Bounce<Step<A>>) {}

  /** The parser of `f` applied to the value it reads. */
  [MAP]<B>(f: (value: A) => B): Parser<B> {
    return new Parser((state) =>
      bind(call(this, state), (step) =>
        land(map(step, (done) => ({ value: f(done.value), state: done.state })))));
  }

  /** The parser `f` makes from the value this one reads, run from the state after it. */
  [CHAIN]<B>(f: (value: A) => Parser<B>): Parser<B> {
    return new Parser((state) =>
      bind(call(this, state), (step) => match<Done<A>, Failure, Bounce<Step<B>>>(step, {
        Right: (done) => call(f(done.value), done.state),
        Left: (failure) => land(fail<B>(failure)),
      })));
  }
}

/** The bounce of running `p` from `state`. It is a jump, so the run does not nest the caller's. */
const call = <A>(p: Parser<A>, state: State): Bounce<Step<A>> => jump(() => p.run(state));

/** The parser of a step that reads nothing else: `read` gives the step from the state. */
const lift = <A>(read: (state: State) => Step<A>): Parser<A> =>
  new Parser((state) => land(read(state)));

/**
 * The parser `p` and then the parser `f` makes from its value, run from the state after `p`.
 * This is `flatMap` of the parser: `flatMap` from `@tinker/functional` types a parser as a Chain,
 * so the typed CHAIN method is used here, with the same result.
 */
const andThen = <A, B>(p: Parser<A>, f: (value: A) => Parser<B>): Parser<B> => p[CHAIN](f);

/** The parser of a value, which reads nothing. */
const succeed = <A>(value: A): Parser<A> => lift((state) => ok(value, state));

/** The parser of the state's position, which reads nothing. */
const position = (): Parser<number> => lift((state) => ok(state.pos, state));

/** The parser that moves the position on by `count` characters. */
const skip = (count: number): Parser<void> =>
  lift((state) => ok<void>(undefined, { ...state, pos: state.pos + count }));

/**
 * The parser `then` when `test` holds of the state, and `otherwise` when it does not. Both are
 * thunks, so a grammar that contains itself is built one step at a time.
 */
function branch<A>(
  test: (state: State) => boolean,
  then: () => Parser<A>,
  otherwise: () => Parser<A>,
): Parser<A> {
  return new Parser((state) => call(test(state) ? then() : otherwise(), state));
}

/**
 * Runs `item` again and again, each run from where the last one stopped, and collects the
 * values. The first failure ends the run: its state is where the run stops, and its error is
 * not reported here. An item that fails has read nothing, so the failure is the end of the
 * items, not an error of the source. Each run of the item is a jump, so long inputs do not
 * grow the call stack.
 */
function many<A>(item: Parser<A>): Parser<A[]> {
  return new Parser((state) => {
    const values: A[] = [];
    const loop = (current: State): Bounce<Step<A[]>> =>
      bind(call(item, current), (step) => match<Done<A>, Failure, Bounce<Step<A[]>>>(step, {
        Right: (done) => {
          values.push(done.value);
          return jump(() => loop(done.state));
        },
        Left: (failure) => land(ok(values, failure.state)),
      }));
    return loop(state);
  });
}

/**
 * The parser `p`, and when it fails, the value `handle` makes of the failure, with the state
 * `handle` gives. `start` is the state `p` began in.
 */
function recover<A>(
  p: Parser<A>,
  handle: (failure: Failure, start: State) => Done<A>,
): Parser<A> {
  return new Parser((start) => bind(call(p, start), (step) =>
    land(match<Done<A>, Failure, Step<A>>(step, {
      Right: (done) => Right.of<Done<A>, Failure>(done),
      Left: (failure) => Right.of<Done<A>, Failure>(handle(failure, start)),
    }))));
}

/**
 * The parser `p` with `name` open: the element's children read inside it. When it ends, the
 * open elements are the ones there were before, in every case, a success or a failure.
 */
function withOpen<A>(name: string, p: Parser<A>): Parser<A> {
  return new Parser((state) => {
    const restore = (after: State): State => ({ ...after, open: state.open });
    return bind(call(p, { ...state, open: { name, outer: state.open } }), (step) =>
      land(match<Done<A>, Failure, Step<A>>(step, {
        Right: (done) => ok(done.value, restore(done.state)),
        Left: (failure) => err(failure.error, restore(failure.state)),
      })));
  });
}

/** The state with `error` added to the errors found. */
const addError = (state: State, error: TemplateSyntaxError): State => ({
  ...state,
  found: { error, earlier: state.found },
});

/** The errors found, in the order they were found. */
function foundInOrder(found: FoundErrors): TemplateSyntaxError[] {
  const errors: TemplateSyntaxError[] = [];
  for (let node = found; node !== undefined; node = node.earlier) {
    errors.push(node.error);
  }
  return errors.reverse();
}

/** Whether an element named `name` is open, names compared without their case. */
function isOpen(open: OpenElements, name: string): boolean {
  for (let node = open; node !== undefined; node = node.outer) {
    if (sameName(node.name, name)) {
      return true;
    }
  }
  return false;
}

/** The state moved to the next `<` after `from`, or to the end of the source. */
function resume(source: string, state: State, from: number): State {
  const next = source.indexOf("<", from + 1);
  return { ...state, pos: next === -1 ? source.length : next };
}

/** One item of a start tag: an attribute with where it starts, or the error that dropped one. */
type AttributeItem
  = | { readonly kind: "attribute"; readonly at: number; readonly attribute: AttributeNode }
    | { readonly kind: "error"; readonly error: TemplateSyntaxError };

/** Reads the source from left to right, one node at a time, with no state kept between calls. */
class Scanner {
  constructor(private readonly source: string) {}

  /** The whole template: its nodes, and the errors found in it. */
  scan(): { nodes: TemplateNode[]; errors: TemplateSyntaxError[] } {
    // The top level never fails: its items stop only at the end of the source.
    const read = valueOrThrow(trampoline(this.topLevel()
      .run({ pos: 0, open: undefined, found: undefined })));
    return { nodes: read.value, errors: foundInOrder(read.state.found) };
  }

  /** The nodes of the top level, up to the end of the source. */
  private topLevel(): Parser<TemplateNode[]> {
    return map(many(this.topItem()), (lists) => lists.flat());
  }

  /** One item of the top level: a node, or a closing tag with no element open (reported). */
  private topItem(): Parser<TemplateNode[]> {
    return branch(
      (state) => this.atEnd(state),
      () => this.stop(),
      () => branch(
        (state) => this.startsWith(state, "</"),
        () => this.strayClosingTag(),
        () => this.node(),
      ),
    );
  }

  /** A closing tag with no element open: reported, and scanning goes on at the next tag. */
  private strayClosingTag(): Parser<TemplateNode[]> {
    return lift((state) => ok<TemplateNode[]>([], resume(
      this.source,
      addError(state, this.error("closing tag with no element open", state.pos)),
      state.pos,
    )));
  }

  /** One item of the children of the element `name`, which opened at `start`. */
  private childItem(name: string, start: number): Parser<TemplateNode[]> {
    return branch(
      (state) => this.atEnd(state),
      () => this.stop(),
      () => branch(
        (state) => this.startsWith(state, "</"),
        () => this.closingItem(name, start),
        () => this.node(),
      ),
    );
  }

  /**
   * A closing tag among the children: a stray one (closing nothing open) is reported and
   * skipped. The element's own closing tag, or an enclosing element's, ends the children, and
   * is read by `closingTag` after them. Nothing is read in those cases, so the items stop there.
   */
  private closingItem(name: string, start: number): Parser<TemplateNode[]> {
    return new Parser((state) => bind(call(this.closingTag(name, start), state), (step) =>
      match<Done<boolean>, Failure, Bounce<Step<TemplateNode[]>>>(step, {
        Right: (done) => done.value
          ? call(this.stop(), state)
          : land(ok<TemplateNode[]>([], done.state)),
        Left: () => call(this.stop(), state),
      })));
  }

  /** A node, or none for a comment. A node that fails is reported, and dropped. */
  private node(): Parser<TemplateNode[]> {
    return recover(
      branch(
        (state) => this.startsWith(state, "<!--"),
        () => map(this.comment(), (): TemplateNode[] => []),
        () => branch(
          (state) => this.startsWith(state, "<!"),
          () => this.failHere("only comments can start with <!"),
          () => branch(
            (state) => this.matches(state, ELEMENT_START),
            () => map(this.element(), (element): TemplateNode[] => [element]),
            () => map(this.text(), (text): TemplateNode[] => [text]),
          ),
        ),
      ),
      // The node is dropped; scanning goes on at the next tag after the problem.
      (failure, start) => ({
        value: [],
        state: resume(
          this.source,
          addError(failure.state, failure.error),
          Math.max(failure.state.pos, start.pos),
        ),
      }),
    );
  }

  private element(): Parser<ElementNode> {
    return andThen(position(), (start) =>
      andThen(skip(1), () =>
        andThen(this.name(), (name) =>
          andThen(this.startTagRest(start, name), ({ attributes, selfClosing }) =>
            andThen(
              selfClosing || VOID_ELEMENTS.has(name.toLowerCase())
                ? succeed<TemplateNode[]>([])
                : this.contentOf(name, start),
              (children) =>
                map(position(), (end) => element(name, attributes, children, start, end)),
            )))));
  }

  /** The children of an element, and its closing tag, which is consumed. */
  private contentOf(name: string, start: number): Parser<TemplateNode[]> {
    const lower = name.toLowerCase();
    if (RAW_TEXT_ELEMENTS.has(lower) || ESCAPABLE_RAW_TEXT_ELEMENTS.has(lower)) {
      // The text ends at the element's own closing tag, which is the one to consume.
      return andThen(this.rawText(name, ESCAPABLE_RAW_TEXT_ELEMENTS.has(lower)), (nodes) =>
        map(this.closingTag(name, start), () => nodes));
    }
    return this.childrenOf(name, start);
  }

  /** The children of an element, up to its closing tag, which is consumed. */
  private childrenOf(name: string, start: number): Parser<TemplateNode[]> {
    return withOpen(name, andThen(many(this.childItem(name, start)), (lists) =>
      map(this.closingTag(name, start), () => lists.flat())));
  }

  /**
   * Text up to the next markup. `{{ }}` is skipped whole, so markup in it is not read, and so
   * is a block header up to its body's `{`: a `<` in a `@case` pattern is not a tag.
   */
  private text(): Parser<TextNode> {
    return lift((state) => {
      const start = state.pos;
      const end = this.textEnd(start);
      return ok<TextNode>(
        { kind: "text", value: decodeReferences(this.source.slice(start, end)), span: { start, end } },
        { ...state, pos: end },
      );
    });
  }

  /** Where the text starting at `start` ends: the next markup, or the end of the source. */
  private textEnd(start: number): number {
    let pos = start;
    while (!this.atEndAt(pos) && !this.matchesAt(pos, MARKUP)) {
      pos = this.blockHeaderEnd(pos) ?? this.interpolationEnd(pos) ?? pos + 1;
    }
    return pos;
  }

  /** Where the body of a block header starting at `pos` opens, if a header starts there. */
  private blockHeaderEnd(pos: number): number | undefined {
    return this.source[pos] === "@" ? blockBodyBrace(this.source, pos) : undefined;
  }

  /** Where the `{{ }}` starting at `pos` ends, or undefined when there is none there. */
  private interpolationEnd(pos: number): number | undefined {
    const close = this.source.startsWith("{{", pos) ? this.source.indexOf("}}", pos + 2) : -1;
    return close === -1 ? undefined : close + 2;
  }

  /**
   * Everything up to the closing tag of a raw text element, as one text. Its references are
   * decoded when `decode` is set (`textarea`, `title`), and kept as written otherwise.
   */
  private rawText(name: string, decode: boolean): Parser<TemplateNode[]> {
    return lift((state) => {
      const closing = new RegExp(`</${name}`, "gi");
      closing.lastIndex = state.pos;
      const closingAt = closing.exec(this.source);
      const start = state.pos;
      const end = closingAt?.index ?? this.source.length;
      const raw = this.source.slice(start, end);
      const value = decode ? decodeReferences(raw) : raw;
      const nodes: TemplateNode[] = value === ""
        ? []
        : [{ kind: "text", value, span: { start, end } }];
      return ok(nodes, { ...state, pos: end });
    });
  }

  /**
   * The closing tag of the element `name`, which opened at `openedAt`. The result is true when
   * the tag ends the element, or when it is an enclosing element's (then it is left unread),
   * and false for a closing tag that closes nothing open: it is reported and read. A failure
   * when the source ends first, or the tag is malformed.
   */
  private closingTag(name: string, openedAt: number): Parser<boolean> {
    return branch(
      (state) => this.atEnd(state),
      () => lift((state) => err(this.error(`<${name}> is never closed`, openedAt), state)),
      () => andThen(position(), (at) =>
        andThen(skip(2), () =>
          andThen(this.name(), (closing) =>
            andThen(this.spaces(), () =>
              andThen(this.expect(">"), () => this.closingResult(name, openedAt, at, closing)))))),
    );
  }

  /** What a closing tag named `closing`, at `at`, does to the element `name`. */
  private closingResult(
    name: string,
    openedAt: number,
    at: number,
    closing: string,
  ): Parser<boolean> {
    return lift((state) => {
      if (sameName(closing, name)) {
        return ok(true, state);
      }
      if (isOpen(state.open, closing)) {
        const reported = addError(state, this.error(`<${name}> is never closed`, openedAt));
        return ok(true, { ...reported, pos: at });
      }
      return ok(false, addError(state, this.error(`</${closing}> does not close <${name}>`, at)));
    });
  }

  /** The attributes of a start tag, up to and including its `>` or `/>`. */
  private startTagRest(
    openedAt: number,
    name: string,
  ): Parser<{ attributes: AttributeNode[]; selfClosing: boolean }> {
    return andThen(many(this.attributeItem()), (items) =>
      andThen(this.reportAttributes(items), (attributes) =>
        map(this.tagEnd(openedAt, name), (selfClosing) => ({ attributes, selfClosing }))));
  }

  /** The next attribute of a start tag, or a failure at its end, `>`, or `/>`. */
  private attributeItem(): Parser<AttributeItem> {
    return andThen(this.spaces(), () =>
      branch(
        (state) => this.atEnd(state) || this.startsWith(state, ">") || this.startsWith(state, "/>"),
        () => this.stop(),
        () => this.attributeOrError(),
      ));
  }

  /** An attribute. One that fails is kept as an error, and the tag goes on at its `>`. */
  private attributeOrError(): Parser<AttributeItem> {
    return new Parser((state) => {
      const at = state.pos;
      return bind(call(this.attribute(), state), (step) =>
        land(match<Done<AttributeNode>, Failure, Step<AttributeItem>>(step, {
          Right: (done) => ok<AttributeItem>({ kind: "attribute", at, attribute: done.value }, done.state),
          Left: (failure) => ok<AttributeItem>(
            { kind: "error", error: failure.error },
            this.skipToTagEnd(failure.state),
          ),
        })));
    });
  }

  /**
   * The attributes read, in order, with their errors. A duplicate attribute is an error, and
   * is dropped; an attribute that failed is an error too.
   */
  private reportAttributes(items: readonly AttributeItem[]): Parser<AttributeNode[]> {
    return lift((state) => {
      const { attributes, state: reported } = items.reduce<{
        attributes: AttributeNode[];
        state: State;
      }>(
        (acc, item) => {
          if (item.kind === "error") {
            return { attributes: acc.attributes, state: addError(acc.state, item.error) };
          }
          const { name } = item.attribute;
          if (acc.attributes.some((known) => known.name === name)) {
            const error = this.error(`duplicate attribute ${name}`, item.at);
            return { attributes: acc.attributes, state: addError(acc.state, error) };
          }
          return { attributes: [...acc.attributes, item.attribute], state: acc.state };
        },
        { attributes: [], state },
      );
      return ok(attributes, reported);
    });
  }

  /** The `>` or `/>` that ends a start tag: false for `>`, true for `/>`. */
  private tagEnd(openedAt: number, name: string): Parser<boolean> {
    return branch(
      (state) => this.atEnd(state),
      () => lift((state) => err(this.error(`<${name} is never closed`, openedAt), state)),
      () => branch(
        (state) => this.startsWith(state, ">"),
        () => map(this.expect(">"), () => false),
        () => map(this.expect("/>"), () => true),
      ),
    );
  }

  /** Moves to the `>` that ends the start tag, or to the end of the source. */
  private skipToTagEnd(state: State): State {
    const end = this.source.indexOf(">", state.pos);
    return { ...state, pos: end === -1 ? this.source.length : end };
  }

  /** `name`, `name=value`, or `name="value"` (or with single quotes). */
  private attribute(): Parser<AttributeNode> {
    return andThen(this.token(ATTRIBUTE_NAME, "expected an attribute name"), (name) =>
      andThen(this.spaces(), () =>
        map(this.optionalValue(), (value) => ({ name, value }))));
  }

  /** The `=` and the value after an attribute name, if there is an `=`; otherwise `""`. */
  private optionalValue(): Parser<string> {
    return andThen(this.consumeIf("="), (hasEquals) =>
      hasEquals
        ? andThen(this.spaces(), () => this.attributeValue())
        : succeed(""));
  }

  private attributeValue(): Parser<string> {
    return branch(
      (state) => this.isQuote(state),
      () => this.quotedValue(),
      () => map(
        this.token(UNQUOTED_VALUE, "expected an attribute value"),
        (text) => decodeReferences(text, "attribute"),
      ),
    );
  }

  /** A value in quotes, with its references decoded. */
  private quotedValue(): Parser<string> {
    return lift((state) => {
      const quote = this.source.charAt(state.pos);
      const close = this.source.indexOf(quote, state.pos + 1);
      if (close === -1) {
        return err(this.error("attribute value is never closed", state.pos), state);
      }
      const value = this.source.slice(state.pos + 1, close);
      return ok(decodeReferences(value, "attribute"), { ...state, pos: close + 1 });
    });
  }

  private isQuote(state: State): boolean {
    const character = this.source.charAt(state.pos);
    return character === "\"" || character === "'";
  }

  private comment(): Parser<void> {
    return lift((state) => {
      const close = this.source.indexOf("-->", state.pos + 4);
      if (close === -1) {
        return err(this.error("comment is never closed", state.pos), state);
      }
      return ok<void>(undefined, { ...state, pos: close + 3 });
    });
  }

  private name(): Parser<string> {
    return this.token(TAG_NAME, "expected an element name");
  }

  /** The text `pattern` matches here. A failure, with `message`, when it matches nothing. */
  private token(pattern: RegExp, message: string): Parser<string> {
    return lift((state) => {
      const taken = this.take(state, pattern);
      return taken.text === ""
        ? err(this.error(message, state.pos), state)
        : ok(taken.text, taken.state);
    });
  }

  /** Skips the spaces here. */
  private spaces(): Parser<void> {
    return lift((state) => ok<void>(undefined, this.take(state, SPACES).state));
  }

  /** Reads `text` if it is here: true when it was, and it is read. */
  private consumeIf(text: string): Parser<boolean> {
    return lift((state) => {
      const after = this.consume(state, text);
      return ok(after !== undefined, after ?? state);
    });
  }

  /** Reads `text`, which must be here. */
  private expect(text: string): Parser<void> {
    return lift((state) => {
      const after = this.consume(state, text);
      return after === undefined
        ? err(this.error(`expected ${text}`, state.pos), state)
        : ok<void>(undefined, after);
    });
  }

  /** A failure at the current position, with `message`. */
  private failHere(message: string): Parser<never> {
    return lift((state) => err(this.error(message, state.pos), state));
  }

  /** The end of a run of items: an item that reads nothing and fails, so `many` stops. */
  private stop(): Parser<never> {
    return lift((state) => err(NO_MORE_ITEMS, state));
  }

  /** The state after `text`, if the source is at it; undefined when it is not. */
  private consume(state: State, text: string): State | undefined {
    return this.startsWith(state, text) ? { ...state, pos: state.pos + text.length } : undefined;
  }

  /** The text `pattern` matches at the state's position, and the state after it (`""` for none). */
  private take(state: State, pattern: RegExp): { text: string; state: State } {
    const sticky = new RegExp(pattern.source, pattern.flags);
    sticky.lastIndex = state.pos;
    const matched = sticky.exec(this.source);
    const text = matched === null ? "" : matched[0];
    return { text, state: { ...state, pos: state.pos + text.length } };
  }

  private matches(state: State, pattern: RegExp): boolean {
    return this.matchesAt(state.pos, pattern);
  }

  private matchesAt(pos: number, pattern: RegExp): boolean {
    const sticky = new RegExp(pattern.source, pattern.flags);
    sticky.lastIndex = pos;
    return sticky.test(this.source);
  }

  private startsWith(state: State, text: string): boolean {
    return this.source.startsWith(text, state.pos);
  }

  private atEnd(state: State): boolean {
    return this.atEndAt(state.pos);
  }

  private atEndAt(pos: number): boolean {
    return pos >= this.source.length;
  }

  /** An error at `at`, with its line and column. */
  private error(message: string, at: number): TemplateSyntaxError {
    const line = this.source.slice(0, at)
      .split("\n").length;
    const column = at - this.source.lastIndexOf("\n", at - 1);
    return new TemplateSyntaxError(message, line, column);
  }
}

/** An element node, from its parts. */
function element(
  name: string,
  attributes: AttributeNode[],
  children: TemplateNode[],
  start: number,
  end: number,
): ElementNode {
  return { kind: "element", name, attributes, children, span: { start, end } };
}

/** Whether two element names are the same: names are compared without their case. */
function sameName(a: string, b: string): boolean {
  return a.toLowerCase() === b.toLowerCase();
}
