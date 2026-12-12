// The @Directive and @Component decorators.
//
// They mark a class and record its metadata. Nothing is registered here:
// a component lists the directives its template may use in `imports`, and
// the template compiler matches their selectors against its elements.
//
// Like Angular (whose compiler turns these decorators into static `ɵdir` /
// `ɵcmp` fields), the metadata is stored as a static property of the class:
// read-only, hidden behind a private symbol, and never inherited.
//
// A component is a directive with a template: @Component also makes the
// class a directive with the same selector.

import type { Provider } from "../../../di/index.ts";
import { defineMetadata, ownMetadata } from "../../../utils/metadata.ts";
import type { MaybeForwardRef } from "../../../utils/forward-ref.ts";
import type { AbstractClass, Class } from "../../../utils/types.ts";
import type { CompiledNode } from "../template/compile.ts";
import { match, use, type Maybe } from "@tinker/functional";

/** What a directive declares about itself. */
export interface DirectiveMetadata {
  /** Where the directive applies, e.g. `"[highlight]"`. */
  readonly selector: string;
  /**
   * The name a template uses to get this instance: `#name="exportAs"` on the
   * element it is on. Without it, the directive can only be read by its type.
   */
  readonly exportAs?: string | undefined;
  /**
   * Bindings on the host element: event listeners, calling a method with or without the event
   * (`{ "(click)": "toggle($event)" }`), class bindings (`{ "[class.open]": "isOpen()" }`), and
   * attribute bindings (`{ "[attr.title]": "label()" }`). Property bindings (`[prop]`) are not
   * supported yet.
   */
  readonly host?: Readonly<Record<string, string>> | undefined;
  /**
   * Services for this directive and the directives around it: provided in
   * the injector of each element it is on, so each element gets its own,
   * destroyed with it. The directives on that element and on its
   * descendants can inject them.
   */
  readonly providers?: readonly Provider[];
}

/** What a component declares about itself. */
export interface ComponentMetadata extends DirectiveMetadata {
  /**
   * The component's template: its source, parsed and compiled on first use. Or the
   * compiled tree a build step wrote (see @tinker/core/compiler), which is used as it is.
   */
  readonly template: string | readonly CompiledNode[];
  /**
   * The component's CSS. Its selectors match only the elements of its own template
   * (and its host, with `:host`): styles of one component do not leak to others.
   *
   * The escape hatch: `:deep(selector)` styles the elements of a child component's
   * template from here, as in `.card :deep(.title)`. Use it sparingly: the child can
   * rename or restructure its classes, and the rule breaks without a compile error.
   */
  readonly styles?: string;
  /**
   * Services for this component and what it contains: provided in the
   * component's own injector, so each instance of the component gets its
   * own, destroyed with it.
   */
  readonly providers?: readonly Provider[];
  /**
   * The directives the template may use: an element gets each one whose
   * selector it matches. Only these: nothing is matched globally. A class that is not declared
   * yet, such as the component itself, is a `ForwardRef.of(() => Class)`.
   */
  readonly imports?: readonly MaybeForwardRef<Class<object>>[];
  /**
   * Directives applied to the component's own host element, whatever its
   * selector says: created before the component, in its injector, so the
   * component can inject them (composition, instead of inheritance).
   */
  readonly hostDirectives?: readonly Class<object>[];
  /**
   * Whether the component renders only in a browser. A server render leaves its element empty,
   * marked with `tk-browser-only`, and does not create it, its content or the other directives on
   * its element; the browser creates it there as the page hydrates. For a component that cannot
   * run on a server (one that reads the window, draws on a canvas, or loads the user's own
   * data). A root component is always rendered.
   */
  readonly browserOnly?: boolean;
}

/** Keys of the static metadata properties (module-private). */
const DIRECTIVE_METADATA: unique symbol = Symbol("directive metadata");
const COMPONENT_METADATA: unique symbol = Symbol("component metadata");

/** Class decorator: marks the class as a directive. */
export function Directive(options: DirectiveMetadata) {
  return function <C extends AbstractClass>(target: C, _context: ClassDecoratorContext<C>): void {
    defineDirective(target, options);
  };
}

/**
 * The options of `@Component`. The template and the CSS are inline (`template`, `styles`),
 * or files next to the class (`templateUrl`, `styleUrls`). A build reads each file into the
 * inline option it replaces (see the compiler's `tinkerCompiler`).
 */
export type ComponentOptions = Omit<ComponentMetadata, "template"> & {
  /**
   * The CSS files, relative to the source file of the class, in a list. They are joined in
   * order into `styles`. Needs the compiler plugin.
   */
  readonly styleUrls?: readonly string[];
} & (
  | { readonly template: ComponentMetadata["template"]; readonly templateUrl?: undefined }
  | {
    /** The template file, relative to the source file of the class. Needs the compiler plugin. */
    readonly templateUrl: string;
    readonly template?: undefined;
  }
);

/** Class decorator: marks the class as a component (and therefore a directive). */
export function Component(options: ComponentOptions) {
  if (options.templateUrl !== undefined || options.styleUrls !== undefined) {
    throw new Error(
      "@Component: templateUrl and styleUrls are read at build time, so they need the Tinker compiler "
      + "(tinkerCompiler() in the Vite config). Without it, write the template and styles inline",
    );
  }
  return function <C extends AbstractClass>(target: C, _context: ClassDecoratorContext<C>): void {
    defineComponent(target, options);
  };
}

/**
 * Record the directive metadata of `target`, as `@Directive` does. Plain code can
 * declare a class this way too, e.g. a mock built at runtime.
 * @privateAPI Not in the public index, for the testing helpers only. Do not use it in an app,
 * unless you accept that it may change without notice.
 */
export function defineDirective<C extends AbstractClass>(
  target: C,
  options: DirectiveMetadata,
): void {
  const recorded: DirectiveMetadata = Object.freeze({
    selector: options.selector,
    ...(options.exportAs && { exportAs: options.exportAs }),
    ...(options.host && { host: Object.freeze({ ...options.host }) }),
    ...(options.providers && { providers: Object.freeze([...options.providers]) }),
  });
  defineMetadata(target, DIRECTIVE_METADATA, recorded);
}

/**
 * Record the component metadata of `target`, as `@Component` does, and the directive
 * metadata a component has too.
 * @privateAPI Not in the public index, for the testing helpers only. Do not use it in an app,
 * unless you accept that it may change without notice.
 */
export function defineComponent<C extends AbstractClass>(
  target: C,
  options: ComponentMetadata,
): void {
  defineDirective(target, {
    selector: options.selector,
    host: options.host,
    exportAs: options.exportAs,
  });
  const recorded: ComponentMetadata = Object.freeze({
    selector: options.selector,
    template: options.template,
    ...(options.styles !== undefined && { styles: options.styles }),
    ...(options.exportAs && { exportAs: options.exportAs }),
    ...(options.host && { host: Object.freeze({ ...options.host }) }),
    ...(options.providers && { providers: Object.freeze([...options.providers]) }),
    ...(options.imports && { imports: Object.freeze([...options.imports]) }),
    ...(options.hostDirectives && { hostDirectives: Object.freeze([...options.hostDirectives]) }),
    ...(options.browserOnly === true && { browserOnly: true }),
  });
  defineMetadata(target, COMPONENT_METADATA, recorded);
}

/** The directive metadata of `type` (components included), if it is a directive. */
export function getDirectiveMetadata(type: AbstractClass): Maybe<DirectiveMetadata> {
  return ownMetadata(type, DIRECTIVE_METADATA);
}

/** The component metadata of `type`, if it is a component. */
export function getComponentMetadata(type: AbstractClass): Maybe<ComponentMetadata> {
  return ownMetadata(type, COMPONENT_METADATA);
}
