// The template builder: turns a compiled template into DOM nodes for one
// component instance, and keeps the bindings it created along the way, so
// the view's watch can update them.
//
//   const template = templateBuilderFactory.create(component);
//   const nodes = template.build(compiledNodes);   // the DOM, bindings collected
//   watch(() => template.update(), scheduler);     // evaluate them, in template order
//
// One builder per view, created by the TemplateBuilderFactory (an app
// service, so builders get the app's services through DI). Today the
// bindings are the `{{ }}` texts; `[prop]` bindings and directive inputs
// will be collected and updated here too.

import type { ViewNode } from "../runtime/schedulers/view-scheduler.ts";
import { inject, Injectable, type Injector, runInInjectionContext } from "../../../di/index.ts";
import type { Renderer } from "../renderer.ts";
import { type Binding, BindingFactory } from "../runtime/text-binding.ts";
import type { ComponentView } from "../runtime/component-view.ts";
import type {
  CompiledDeclaration,
  CompiledElement,
  DomFallback,
  TemplateReference,
  CompiledMap,
  CompiledLet,
  CompiledMatch,
  CompiledNode,
  CompiledText,
} from "../template/compile.ts";
import { outputsNamed } from "../authoring/output.ts";
import { bindInputsToAttributes, inputsNamed, type AttributeReport } from "../authoring/input.ts";
import { type Owned, ownerName } from "../runtime/owner.ts";
import { devChecks, Scope, warnShadows } from "../template/scope.ts";
import { evaluate } from "../template/evaluate.ts";
import { requireMethod, runHandler } from "../template/handler.ts";
import { computed, isSignal, type Signal, signal } from "../../../signals/index.ts";
import type { Class } from "../../../utils/types.ts";
import { DEV_MODE, DEV_WARNING, RENDERER } from "../tokens.ts";
import { BROWSER_ONLY, HYDRATION_MARKERS, SLOT_END, SLOT_START } from "../../hydration-markers.ts";
import { getComponentMetadata } from "../authoring/decorators.ts";
import { HYDRATION, NO_HYDRATION } from "../hydration.ts";
import { listenWithModifiers } from "../runtime/event-listener.ts";
import type { ComponentFactory } from "./component-factory.ts";
import { DirectiveFactory, type ElementComponent } from "./directive-factory.ts";
import type { View } from "../runtime/view.ts";
import { MatchBinding, match as matchPattern } from "../runtime/match-binding.ts";
import { namesOf } from "../template/pattern.ts";
import { ClassMapBinding } from "../runtime/class-map-binding.ts";
import { ContainerPlacement, ElementPlacement, type Placement } from "../runtime/placement.ts";
import { MapBinding } from "../runtime/map-binding.ts";
import type { EmbeddedView } from "../runtime/embedded-view.ts";
import { EmbeddedViewFactory } from "./embedded-view-factory.ts";
import { TemplateRef } from "../runtime/template-ref.ts";
import { ContentQueries, type ViewQueries } from "../runtime/view-queries.ts";
import { type StyleScope, scopeOfComponent } from "../runtime/component-styles.ts";
import { match, map, flatMap, getOrElse, valueOrThrow, Some, None, fromNullable, use, type Either, type Maybe, partial, run } from "@tinker/functional";

/** Creates the TemplateBuilder of each view, with the app's services. */
@Injectable()
export class TemplateBuilderFactory {
  private readonly renderer = inject(RENDERER);
  private readonly bindingFactory = inject(BindingFactory);
  private readonly directiveFactory = inject(DirectiveFactory);
  private readonly embedded = inject(EmbeddedViewFactory);
  /** Whether the app is in development mode: its checks, and its placeholders for failures. */
  private readonly devMode = inject(DEV_MODE);
  /** Whether a `<slot>` marks the content it shows, for hydration: on a server only (#432). */
  readonly markSlots = inject(HYDRATION_MARKERS, { optional: true }) ?? false;
  /** The app's hydration: adopts the server's nodes in the first render (#432). */
  readonly hydration = inject(HYDRATION, { optional: true }) ?? NO_HYDRATION;
  /** The dev-mode checks, in development mode only. */
  private readonly checks = this.devMode ? devChecks(inject(DEV_WARNING)) : undefined;

  /**
   * A builder for the template of `component`, creating the components in
   * its template with `components` (the ComponentFactory building `component`).
   */
  /**
   * A builder for `component`'s template. `scope` is what its expressions read
   * names from: by default the component alone, and for an embedded view the
   * component and the `@let`s above the block.
   */
  create(
    component: object,
    components: ComponentFactory,
    queries: ViewQueries,
    scope = new Scope(component, new Map(), this.checks),
    root = true,
    node: ViewNode = {},
    contents: readonly ContentQueries[] = [],
  ): TemplateBuilder {
    return new TemplateBuilder(
      component,
      this.renderer,
      this.bindingFactory,
      this.directiveFactory,
      components,
      scope,
      this,
      this.embedded,
      queries,
      root,
      node,
      this.devMode,
      contents,
    );
  }
}

/** An element built with directives or a component, waiting for its view. */
interface ElementWithDirectives {
  /** Where its directives sit: its element, or its container's anchor. */
  readonly placement: Placement;
  readonly node: CompiledElement;
  /** Its references to a directive or component: set once those exist. */
  readonly references: readonly PendingReference[];
  /** A component's element: the content of its children, by slot name, for the component. */
  readonly projected: ReadonlyMap<string, Node[]>;
  /** The nearest enclosing element with directives (its index), if any. */
  readonly parent: Maybe<number>;
  /**
   * The content registries of the components whose content this element is in: as a direct
   * match for the component it is a direct child of, as a descendant for the others.
   */
  readonly contents: readonly { readonly registry: ContentQueries; readonly direct: boolean }[];
  /** The content registry of this element's component, handed to the component. */
  readonly content?: ContentQueries | undefined;
}

/** A reference to a directive or to the component on an element, set when they are created. */
interface PendingReference {
  readonly name: string;
  readonly target: Exclude<TemplateReference["target"], { readonly kind: "element" }>;
  readonly value: Signal<unknown>;
}

export class TemplateBuilder {
  /**
   * The bindings the view's watch updates: the template's (text and class
   * bindings, in template order), then the host bindings of its directives
   * and of the component.
   */
  private readonly bindings: Binding[] = [];
  /** The elements with directives, in template order (parents before children). */
  private readonly withDirectives: ElementWithDirectives[] = [];
  /** While building: the enclosing elements with directives (their indexes). */
  private readonly enclosing: number[] = [];
  /** The matches built: their binding, and the index of their element (undefined: the root). */
  private readonly matches: {
    readonly binding: MatchBinding | MapBinding;
    readonly parent: number | undefined;
  }[] = [];

  /** The content this template's `<slot>`s show, by name; a slot takes its content once. */
  private projected = new Map<string, Node[]>();
  /** The template variables built, recorded in the component's registry once the view exists. */
  private readonly variables: { name: string; value: Signal<unknown>; node: Node }[] = [];
  /** Set while a component's element children are built: the registry of their direct matches. */
  private contentSink: ContentQueries | undefined;
  /** The content registries of the components whose content is being built: see `contents`. */
  private readonly contentStack: ContentQueries[] = [];

  /**
   * @param component The instance whose fields the template's expressions read.
   * @param renderer Creates the DOM nodes.
   * @param bindingFactory Creates the bindings.
   * @param directiveFactory Creates the directives of the elements.
   * @param components Creates the components of the elements.
   */
  /** The names this template's expressions read: its component's fields and its `@let`s. */
  private readonly scope: Scope;
  /** Set when the component has styles: each element it creates gets its attribute. */
  private readonly styleScope: StyleScope | undefined;

  constructor(
    /** The component whose template this builds. */
    readonly component: object,
    private readonly renderer: Renderer,
    private readonly bindingFactory: BindingFactory,
    private readonly directiveFactory: DirectiveFactory,
    private readonly components: ComponentFactory,
    scope: Scope,
    private readonly factory: TemplateBuilderFactory,
    private readonly embedded: EmbeddedViewFactory,
    private readonly queries: ViewQueries,
    /** Whether this is the component's own template, not an embedded view of it. */
    private readonly root: boolean,
    /** The view this builds, in the view tree: a block's views are owned by it. */
    readonly node: ViewNode,
    /** In development mode, a failed child leaves a comment naming it in its element. */
    private readonly devMode: boolean,
    /**
     * The content registries of the components whose content is being built (the innermost
     * last): the elements built are their content. An embedded view starts with those of the
     * place its block is in.
     */
    private readonly contents: readonly ContentQueries[] = [],
  ) {
    this.scope = scope;
    this.styleScope = scopeOfComponent(component.constructor as Class<object>);
  }

  /**
   * Build the DOM for `nodes` (and their children), collecting their bindings.
   * `projected` is the content of the component's element, by slot name, which
   * the template's `<slot>`s show.
   */
  build(
    nodes: readonly CompiledNode[],
    projected: ReadonlyMap<string, Node[]> = new Map(),
  ): Node[] {
    this.projected = new Map(projected);
    return this.buildAll(nodes);
  }

  private buildAll(nodes: readonly CompiledNode[]): Node[] {
    return nodes.flatMap((node) => this.buildNode(node));
  }

  /**
   * Create the directives and components of the elements built, once their
   * view exists: in template order (parents first). An element's directives
   * get its own injector, child of the enclosing element's (or of
   * `componentInjector`), so they can inject the directives of their element
   * and of its ancestors. Then the element's component, if any, is created
   * there, so it can inject them too; `view` owns it.
   */
  createDirectivesAndComponents(view: View, componentInjector: Injector): void {
    const injectors: Injector[] = [];
    for (const { name, value, node } of this.variables) {
      view.addDestroyCallback(this.queries.addVariable(name, value, node));
    }
    this.attachMatches(undefined, view, componentInjector);
    for (const [index, entry] of this.withDirectives.entries()) {
      const { placement, node, parent, projected, references, contents, content } = entry;
      // A component is only on an element; the node the instances are view queries of.
      const element = placement.kind === "element" ? placement.element : undefined;
      const queried: Node = element ?? (placement as ContainerPlacement).anchor;
      const parentInjector = match(
        parent,
        { Some: (index) => injectors[index]!, None: () => componentInjector },
      );
      // Host bindings on this element (its directives', its component's) join
      // this view's watch, except for the classes this template binds on it:
      // the template's own binding takes precedence.
      const boundHere = new Set([
        ...node.classBindings.map(({ name }) => `class:${name}`),
        ...node.styleBindings.map(({ name }) => `style:${name}`),
        ...node.attributeBindings.map(({ name }) => `attr:${name}`),
      ]);
      const hostBindings = (bindings: readonly Binding[]) => this.addBindings(bindings
        .filter((binding) => binding.key === undefined || !boundHere.has(binding.key)));
      // The input bindings not set yet. They are set in two passes: those a component's own
      // inputs reach, when it is built (it can be built early, from a directive's constructor),
      // then every binding, once all the element's instances exist.
      const pending = new Set(node.inputBindings);
      const bindInputs = (owned: readonly Owned[], final: boolean): void => {
        if (final) {
          // Every binding is checked against every instance, including those set when the
          // component was built (which saw only the instances that existed then).
          for (const binding of node.inputBindings) {
            reached(owned, "input", binding.name, binding.owner, node.name);
          }
        }
        const ready = [...pending].filter((binding) => final || reachesInput(binding, owned));
        const binders = ready.map(({ name, owner, expression }) => {
          const targets = reached(owned, "input", name, owner, node.name);
          const property = owner === undefined && targets.length === 0 && element !== undefined
            ? this.renderer.propertyNameOf(element, name)
            : undefined;
          return property !== undefined && element !== undefined
            ? this.bindingFactory.property(element, property, expression, this.scope)
            : this.bindingFactory.inputs(name, expression, this.scope, targets, node.name);
        });
        for (const binder of binders) {
          binder.update();
        }
        this.addBindings(binders);
        for (const binding of ready) {
          pending.delete(binding);
        }
      };
      // The component of this element, if any, as the element's injector provides it. It is built
      // before the element's directives, so a directive that injects it gets it built.
      let componentView: Either<ComponentView<object>, Error> | undefined;
      const ensureComponent = (
        type: Class<object>,
        elementInjector: Injector,
      ): Either<ComponentView<object>, Error> => {
        componentView ??= this.components.create(type, element, {
          parentInjector: elementInjector,
          parentView: view,
          node: this.node,
          projected,
          contentQueries: content,
          adoptHostBindings: hostBindings,
          typeProvided: true,
          setInputs: (component) => {
            bindInputsToAttributes(component, node.attributes, this.attributeReport(node.name));
            bindInputs([
              ...this.ownedOf(node.directives, directives),
              ...this.ownedOf([type], [component]),
            ], false);
          },
        });
        return componentView;
      };
      const elementComponent = match(node.component, {
        Some: (type): ElementComponent => ({
          type,
          providers: this.components.elementProvidersOf(type),
          build: (elementInjector) => {
            ensureComponent(type, elementInjector);
          },
          create: (elementInjector) => match(ensureComponent(type, elementInjector), {
            Right: (child) => child.component,
            Left: (error) => {
              throw error;
            },
          }),
        }),
        None: () => undefined,
      });
      let injector = parentInjector;
      let directives: readonly object[] = [];
      if (node.directives.length > 0 || elementComponent !== undefined) {
        const created = this.directiveFactory
          .createOnPlacement(node.directives, placement, view, parentInjector, node.attributes,
            this.attributeReport(node.name), elementComponent);
        injector = created.injector;
        directives = created.instances;
        hostBindings(created.bindings);
      }
      let instances = directives;
      let owner: { readonly type: Class<object>; readonly instance: object } | undefined;
      use(node.component, { Some: (type) => {
        // A child that fails to create loses only itself: its element stays without it, its
        // directives stay, and the parent keeps rendering. The error is reported, not thrown.
        use(ensureComponent(type, injector), {
          Left: (error) => {
            console.error(`${type.name} failed to create, so its element is left without it: ${error.message}`);
            if (this.devMode && element !== undefined) {
              this.renderer.appendChild(element, this.renderer.createComment(`${node.name} failed to create`));
            }
          },
          Right: (child) => {
            // Through the element's injector: the component is destroyed with it.
            runInInjectionContext(injector, () => inject(type));
            instances = [...directives, child.component];
            owner = { type, instance: child.component };
          },
        });
      }, None: () => undefined });
      // Every input of the element, now that all its instances exist (the component is built).
      bindInputs([
        ...this.ownedOf(node.directives, directives),
        ...(owner === undefined ? [] : this.ownedOf([owner.type], [owner.instance])),
      ], true);
      this.resolveReferences(
        node,
        references,
        [
          ...node.directives.map((type, i) => ({ type, instance: directives[i]! })),
          ...(owner ? [owner] : []),
        ],
        owner?.instance,
      );
      // Event bindings: the outputs of the element's directives and component, and the DOM events.
      const owned = [
        ...this.ownedOf(node.directives, directives),
        ...(owner === undefined ? [] : this.ownedOf([owner.type], [owner.instance])),
      ];
      if (element !== undefined) {
        this.bindEvents(node, element, owned, view);
      }
      this.bindTwoWay(node, element, owned, view);
      // The instances are view queries of this component, and content queries of the
      // components they are projected into: removed with their view.
      for (const instance of instances) {
        view.addDestroyCallback(this.queries.add(instance, queried));
        for (const { registry, direct } of contents) {
          view.addDestroyCallback(registry.add(instance, queried, direct));
        }
      }
      injectors.push(injector);
      this.attachMatches(index, view, injector);
    }
  }

  /**
   * The references an element declares: `#name` is the element, set now; the others
   * are returned, to be set once the directives and component on the element exist.
   */
  private declareReferences(node: CompiledElement, element: Node): PendingReference[] {
    const pending: PendingReference[] = [];
    for (const { name, target } of node.references) {
      // A top-level name is also in the component's registry, so `query` can name it; every
      // one is recorded once the view exists, so `queryAll` can.
      const value = this.root ? this.queries.reference(name) : signal<unknown>(undefined);
      this.variables.push({ name, value, node: element });
      this.scope.lets.set(name, value);
      if (target.kind === "element") {
        value.set(element);
      } else {
        pending.push({ name, target, value });
      }
    }
    return pending;
  }

  /**
   * Set the references to directives and components on an element, once those are
   * created: `#name="exportAs"` is the one with that exportAs, `##name` the component.
   */
  private resolveReferences(
    node: CompiledElement,
    references: readonly PendingReference[],
    directives: readonly { readonly type: Class<object>; readonly instance: object }[],
    component: object | undefined,
  ): void {
    // The compiler checked that each reference has its component, or a directive with its
    // exportAs, so what is looked up here is there.
    for (const { target, value } of references) {
      if (target.kind === "component") {
        value.set(component);
        continue;
      }
      const match = directives.find(({ type }) =>
        valueOrThrow(this.directiveFactory.metadataOf(type)).exportAs === target.exportAs);
      value.set(match?.instance);
    }
  }

  /**
   * Build the children of a component's element, grouped by their `slot`
   * attribute (the default slot, "", for the others), for the component to show.
   */
  private projectChildren(
    children: readonly CompiledNode[],
    groups: Map<string, Node[]>,
    content: ContentQueries,
  ): void {
    // Everything built here is content of the component: a direct element child is a direct
    // match, and what is nested in it, or in a block or a container, is a descendant.
    this.contentStack.push(content);
    for (const child of children) {
      const name = slotOf(child);
      this.contentSink = child.kind === "element" ? content : undefined;
      groups.set(name, [...(groups.get(name) ?? []), ...this.buildNode(child)]);
    }
    this.contentSink = undefined;
    this.contentStack.pop();
  }

  /**
   * Bind each `(name)` of `node` two ways, both calling the same handler with
   * the component (the template's owner) as `this`, for each value:
   * - the outputs `name` of `instances` (its directives and component), if any;
   * - the DOM event `name` on `element`, whatever is on it.
   * Both end with `view`.
   */
  private bindEvents(
    node: CompiledElement,
    element: Element,
    owned: readonly Owned[],
    view: View,
  ): void {
    for (const { name, owner, handler, modifiers, domFallback } of node.outputBindings) {
      if (handler.target === undefined) {
        requireMethod(this.component, handler.method, `event "(${name})"`);
      }
      const call = (value: unknown) => runHandler(handler, this.scope, value);
      // `(owner.enter)` with a fallback is the output when `owner` has one, else the DOM event.
      const hasOutput = (item: Owned) =>
        item.owner === owner && outputsNamed([item.instance], name).length > 0;
      const qualified = domFallback === undefined || owned.some(hasOutput);
      if (qualified) {
        const emitters = outputsNamed(reached(owned, "output", name, owner, node.name), name);
        for (const emitter of emitters) {
          view.addDestroyCallback(run(emitter.stream, { next: call }));
        }
      }
      // A qualified output is the directive's alone: the DOM event of that name is not bound.
      let dom: DomFallback | undefined;
      if (owner === undefined) {
        dom = { event: name, modifiers };
      } else if (!qualified) {
        dom = domFallback;
      }
      if (dom !== undefined) {
        view.addDestroyCallback(listenWithModifiers(this.renderer, element, dom, call));
      }
    }
  }

  /**
   * Write back the signal of each `[(name)]="signal"` of `node` (its input side is an input
   * binding of `signal()`): with each value of the `<name>Change` outputs of the element's
   * directives and component (a `model()`), or, with none, with the property after each DOM
   * event that changes it (`input` for `value`, `change` for `checked`). Both end with `view`.
   *
   * @throws If the expression is not a writable signal, or nothing on the element changes `name`.
   */
  private bindTwoWay(
    node: CompiledElement,
    element: Element | undefined,
    owned: readonly Owned[],
    view: View,
  ): void {
    for (const { name, expression } of node.twoWayBindings) {
      const where = `[(${name})] on <${node.name}>`;
      // Read where the value is written: a row's name can stand for another signal later.
      const target = () => writableSignal(evaluate(expression, this.scope), where);
      target();
      const write = (value: unknown) => target()
        .set(value);
      const emitters = outputsNamed(owned.map((item) => item.instance), `${name}Change`);
      if (emitters.length > 0) {
        for (const emitter of emitters) {
          view.addDestroyCallback(run(emitter.stream, { next: write }));
        }
        continue;
      }
      const property = element === undefined
        ? undefined
        : this.renderer.propertyNameOf(element, name);
      const event = property === undefined ? undefined : CHANGE_EVENTS[property.toLowerCase()];
      if (element === undefined || property === undefined || event === undefined) {
        throw new Error(`${where}: no directive or component on it has a model "${name}", and it has no property "${name}" the user changes (${Object.keys(CHANGE_EVENTS)
          .join(", ")})`);
      }
      const read = () => (element as unknown as Record<string, unknown>)[property];
      view.addDestroyCallback(listenWithModifiers(
        this.renderer,
        element,
        { event, modifiers: [] },
        () => write(read()),
      ));
    }
  }

  /** The directives (or the component) with the owner names their selectors give them. */
  /**
   * The directives and components that exist: those of `types` with an instance in `instances`.
   * An instance not made yet (a directive still being built, when a component is built early)
   * is not owned yet, so its inputs are not reached yet.
   */
  private ownedOf(types: readonly Class<object>[], instances: readonly object[]): Owned[] {
    return types.flatMap((type, index) => {
      const instance = instances[index];
      return instance === undefined
        ? []
        : [{
            owner: ownerName(valueOrThrow(this.directiveFactory.metadataOf(type)).selector),
            instance,
          }];
    });
  }

  /** Add bindings for the view's watch to update too (e.g. host bindings). */
  addBindings(bindings: readonly Binding[]): void {
    this.bindings.push(...bindings);
  }

  /** Evaluate every binding, in template order, writing to the DOM what changed. */
  /** Where a plain attribute on `element` that an input cannot read is reported (development). */
  private attributeReport(element: string): AttributeReport | undefined {
    const checks = this.scope.checks;
    return checks === undefined
      ? undefined
      : { element, warn: (message) => checks.warn(message) };
  }

  update(): void {
    for (const binding of this.bindings) {
      binding.update();
    }
  }

  /** A `<slot>` shows the content its name has, once; a text or an element is one node. */
  private buildNode(node: CompiledNode): Node[] {
    const sink = this.contentSink;
    this.contentSink = undefined;
    if (node.kind === "slot") {
      const nodes = this.projected.get(node.name) ?? [];
      this.projected.delete(node.name);
      return this.factory.markSlots
        ? [
            this.renderer.createComment(SLOT_START),
            ...nodes,
            this.renderer.createComment(SLOT_END),
          ]
        : this.factory.hydration.slot(nodes);
    }
    if (node.kind === "match") {
      return [this.buildMatch(node)];
    }
    if (node.kind === "map") {
      return [this.buildMap(node)];
    }
    if (node.kind === "declaration") {
      this.declareTemplate(node);
      return [];
    }
    if (node.kind === "let") {
      this.declareLet(node);
      return [];
    }
    if (node.kind === "element" && node.container) {
      return this.buildContainer(node);
    }
    return [this.buildTextOrElement(node, sink)];
  }

  /**
   * Declares the names a `@let`'s pattern binds. Its value is a computed signal: it sees only the
   * `@let`s declared above it (a snapshot), and reading it makes the reader depend on what it
   * reads. Each name is a computed signal of what the pattern binds it to, or `undefined` when the
   * value does not match the pattern.
   */
  private declareLet(node: CompiledLet): void {
    const above = new Scope(this.component, new Map(this.scope.lets), this.scope.checks);
    const names = namesOf(node.pattern);
    for (const name of names.filter((current) => current in this.component)) {
      this.scope.checks?.warn(`@let ${name} hides the ${this.component.constructor.name} member of the same name: the template reads the @let`);
    }
    warnShadows(this.component, this.scope.checks, this.scope.lets, names);
    const value = computed(partial(evaluate, node.expression, above));
    if (node.pattern.kind === "bind") {
      this.scope.lets.set(node.pattern.name, value);
      return;
    }
    const bound = computed(() => matchPattern(node.pattern, value()));
    for (const name of names) {
      this.scope.lets.set(name, computed(() => bound()
        ?.get(name)));
    }
  }

  /**
   * A match leaves a comment anchor, where its shown branch goes. Its binding
   * is attached once the element it is in has its injector.
   */
  private buildMatch(node: CompiledMatch): Node {
    const anchor = this.factory.hydration.anchor(() => this.renderer.createComment(""));
    if (node.browser === true) {
      // A `@browser` block shows its placeholder on a server; in the browser, its region is
      // rendered fresh, in place of the server's placeholder.
      this.factory.hydration.replaceRegion(anchor);
    }
    const shown = node.browser === true && this.factory.markSlots
      ? { ...node, subject: { kind: "literal" as const, value: false } }
      : node;
    const contents = this.contentsHere();
    const binding = new MatchBinding(
      shown,
      this.scope,
      new Map(this.scope.lets),
      (body, scope, injector) => this.renderBranch(body, scope, anchor, injector, contents),
    );
    this.bindings.push(binding);
    this.matches.push({ binding, parent: this.enclosing.at(-1) });
    return anchor;
  }

  /** A template declared here: a value under its name, rendering nothing in place. */
  private declareTemplate(node: CompiledDeclaration): void {
    const contents = this.contentsHere();
    const template = new TemplateRef(
      node.body,
      node.names,
      this.scope,
      (body, scope, anchor, injector) => this.renderBranch(body, scope, anchor, injector, contents),
    );
    this.scope.lets.set(node.name, signal(template));
  }

  /**
   * A map leaves a comment anchor, after which its rows are placed. Its binding
   * is attached like a match's, once its element has its injector.
   */
  private buildMap(node: CompiledMap): Node {
    const anchor = this.factory.hydration.anchor(() => this.renderer.createComment(""));
    const contents = this.contentsHere();
    const registries = [this.queries, ...contents];
    const binding = new MapBinding(
      node,
      this.scope,
      new Map(this.scope.lets),
      anchor,
      this.renderer,
      (body, scope, rowAnchor, injector) =>
        this.renderBranch(body, scope, rowAnchor, injector, contents),
      { reordered: () => registries.forEach((registry) => registry.reordered()) },
      this.factory.hydration,
    );
    this.bindings.push(binding);
    this.matches.push({ binding, parent: this.enclosing.at(-1) });
    return anchor;
  }

  /** A branch: a template of the component, with the scope given, after `anchor`. */
  private renderBranch(
    body: readonly CompiledNode[],
    scope: Scope,
    anchor: Node,
    injector: Injector,
    contents: readonly ContentQueries[],
  ): EmbeddedView {
    const builder = this.factory.create(
      this.component,
      this.components,
      this.queries,
      scope,
      false,
      { owner: this.node, boundary: this.node.boundary },
      contents,
    );
    return this.embedded.create(builder, body, anchor, injector);
  }

  /**
   * The content registries of the components whose content is being built here: those of the
   * place this view is in, then those of the components being built around this point.
   */
  private contentsHere(): readonly ContentQueries[] {
    return [...this.contents, ...this.contentStack];
  }

  /** Whether `node` is the element of a component that renders only in a browser. */
  private browserOnly(node: CompiledElement): boolean {
    const metadata = flatMap(node.component, getComponentMetadata);
    return getOrElse(map(metadata, (component) => component.browserOnly === true), false);
  }

  /** Attach the matches in `parent` (undefined: the template's root), with `injector`. */
  private attachMatches(parent: number | undefined, view: View, injector: Injector): void {
    for (const match of this.matches) {
      if (match.parent === parent) {
        match.binding.attach(view, injector);
      }
    }
  }

  /** A text with `{{ }}` starts empty and gets a binding, filled by `update`. */
  private buildTextOrElement(node: CompiledText | CompiledElement, sink?: ContentQueries): Node {
    if (node.kind === "text") {
      const { strings, expressions } = node.interpolation;
      const hydration = this.factory.hydration;
      if (expressions.length === 0) {
        return hydration.text(strings[0]!, () => this.renderer.createText(strings[0]!));
      }
      const text = hydration.text(undefined, () => this.renderer.createText(""));
      this.bindings.push(this.bindingFactory.text(text, node.interpolation, this.scope));
      return text;
    }
    const element = this.factory.hydration
      .element(node.name, () => this.renderer.createElement(node.name));
    if (this.styleScope !== undefined) {
      this.renderer.setAttribute(element, this.styleScope.attribute, "");
    }
    for (const attribute of node.attributes) {
      this.renderer.setAttribute(element, attribute.name, attribute.value);
    }
    if (this.factory.markSlots && this.browserOnly(node)) {
      // On a server, a browser-only component's element is left empty: the browser creates it.
      this.renderer.setAttribute(element, BROWSER_ONLY, "");
      return element;
    }
    const pending = this.declareReferences(node, element);
    for (const { name, expression } of node.classBindings) {
      this.bindings.push(this.bindingFactory
        .classToggle(element, name, expression, this.scope));
    }
    for (const { expression } of node.classObjects) {
      this.bindings.push(new ClassMapBinding(element, expression, this.scope, this.renderer));
    }
    for (const { name, expression } of node.styleBindings) {
      this.bindings.push(this.bindingFactory.style(element, name, expression, this.scope));
    }
    for (const { name, expression } of node.attributeBindings) {
      this.bindings.push(this.bindingFactory.attribute(element, name, expression, this.scope));
    }
    const projected = new Map<string, Node[]>();
    const content = match(node.component, {
      Some: () => true,
      None: () => false,
    })
      ? new ContentQueries()
      : undefined;
    const index = this.recordDirectives(new ElementPlacement(element), node, projected, pending, {
      sink,
      content,
    });
    if (content !== undefined) {
      // A component's content is built before the component: it is not adopted (see `slot`).
      this.factory.hydration.fresh(() => this.projectChildren(node.children, projected, content));
    } else {
      const children = this.factory.hydration.within(element, () => this.buildAll(node.children));
      for (const child of children) {
        this.renderer.appendChild(element, child);
      }
    }
    use(index, { Some: () => this.enclosing.pop(), None: () => undefined });
    return element;
  }

  /**
   * A `<tk-container>`: its own content, then its anchor, so the instances its
   * directives render go after that content. Its directives are created with the others.
   */
  private buildContainer(node: CompiledElement): Node[] {
    const anchor = this.renderer.createComment("");
    const pending = this.declareReferences(node, anchor);
    const index = this.recordDirectives(
      new ContainerPlacement(anchor),
      node,
      new Map(),
      pending,
      {},
    );
    const children = this.buildAll(node.children);
    // Hydrating, the server's region for its views follows its content: the anchor takes it.
    this.factory.hydration.adoptAnchor(anchor);
    use(index, { Some: () => this.enclosing.pop(), None: () => undefined });
    return [...children, anchor];
  }

  /**
   * If `node` has directives, a component or event bindings, remember its
   * element (and enter it, for its children).
   */
  private recordDirectives(
    placement: Placement,
    node: CompiledElement,
    projected: Map<string, Node[]>,
    references: readonly PendingReference[],
    links: {
      readonly sink?: ContentQueries | undefined;
      readonly content?: ContentQueries | undefined;
    },
  ): Maybe<number> {
    const hasEvents = node.outputBindings.length > 0;
    // A `[name]` on a plain element sets a DOM property, so the element needs its entry too.
    const hasInputs = node.inputBindings.length > 0;
    if (node.directives.length === 0 && match(node.component, {
      Some: () => false,
      None: () => true,
    }) && !hasEvents && !hasInputs
    && references.length === 0) {
      return None.of();
    }
    const parent = fromNullable(this.enclosing.at(-1));
    const contents = this.contentsHere()
      .map((registry) => ({ registry, direct: registry === links.sink }));
    const index = this.withDirectives.push({
      placement,
      node,
      parent,
      projected,
      references,
      contents,
      ...(links.content === undefined ? {} : { content: links.content }),
    }) - 1;
    this.enclosing.push(index);
    return Some.of(index);
  }
}

/**
 * The instances a binding reaches on an element: those of the owner it names, or, for an
 * unqualified binding, those with the input (or output) of that name. An unqualified
 * binding that would reach two instances is an error: it must name its owner.
 */
/**
 * Whether the input binding can be set from `owned`: one of them has an input of its name (and,
 * for a qualified binding, is the directive or component it names). Used to set the bindings a
 * group reaches without setting the rest, which another group may still reach.
 *
 * @param binding The input binding.
 * @param owned The directives and components the binding may reach.
 * @returns `true` when one of `owned` has the input.
 */
function reachesInput(
  binding: { readonly name: string; readonly owner?: string | undefined },
  owned: readonly Owned[],
): boolean {
  const candidates = binding.owner === undefined
    ? owned
    : owned.filter((item) => item.owner === binding.owner);
  return candidates.some((item) => inputsNamed([item.instance], binding.name).length > 0);
}

function reached(
  owned: readonly Owned[],
  kind: "input" | "output",
  name: string,
  owner: string | undefined,
  elementName: string,
): object[] {
  const [open, close] = kind === "input" ? ["[", "]"] : ["(", ")"];
  const written = (qualified: string) => `${open}${qualified}${close}`;
  const candidates = owner === undefined ? owned : owned.filter((item) => item.owner === owner);
  if (owner !== undefined && candidates.length === 0) {
    const hint = kind === "output" ? ", or a DOM modifier such as .prevent" : "";
    throw new Error(`${written(`${owner}.${name}`)} on <${elementName}>: no directive or component has the selector "${owner}"${hint}`);
  }
  const has = (instance: object) => kind === "input"
    ? inputsNamed([instance], name).length > 0
    : outputsNamed([instance], name).length > 0;
  const reaching = candidates.filter((item) => has(item.instance));
  if (owner !== undefined && reaching.length === 0) {
    throw new Error(`${written(`${owner}.${name}`)} on <${elementName}>: "${owner}" has no ${kind} "${name}"`);
  }
  if (owner === undefined && reaching.length > 1) {
    const owners = reaching.map((item) => item.owner);
    throw new Error(
      `${written(name)} on <${elementName}> would reach ${owners.join(" and ")}: `
      + `write ${written(`${owners[0]}.${name}`)} to choose one`,
    );
  }
  return reaching.map((item) => item.instance);
}

/**
 * The DOM event after which a property a two-way binding reads has changed, by the property's
 * name in lower case: the properties the user changes.
 */
const CHANGE_EVENTS: Readonly<Record<string, string>> = {
  value: "input",
  valueasnumber: "input",
  valueasdate: "input",
  checked: "change",
  selectedindex: "change",
  open: "toggle",
};

/**
 * `value`, which a two-way binding writes: a signal (it carries the signal tag) with a `set`.
 *
 * @param value What the binding's expression gives.
 * @param where The binding, for the error.
 * @returns The signal.
 * @throws If it is not a writable signal.
 */
function writableSignal(value: unknown, where: string): { set(value: unknown): void } {
  if (!isSignal(value) || typeof (value as { set?: unknown }).set !== "function") {
    const what = isSignal(value) ? "a read-only signal (a computed, an input, or a view)" : typeof value;
    throw new Error(`${where}: a two-way binding writes a writable signal, got ${what}`);
  }
  return value as unknown as { set(value: unknown): void };
}

/** The slot a child of a component's element goes to: its `slot` attribute, or the default one. */
function slotOf(node: CompiledNode): string {
  if (node.kind !== "element") {
    return "";
  }
  return node.attributes.find((attribute) => attribute.name === "slot")?.value ?? "";
}
