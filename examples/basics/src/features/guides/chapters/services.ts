// Chapter 3 of the guides: services and injection. It starts with the simplest use, a generated
// service that a component reads, then covers where a service lives, configuration with tokens
// and providers, and cleanup. The samples are data, shown by CodeBlock, and each one was built in
// a generated app.

import { Component } from "@tinker/core";
import { CodeBlock } from "../code-block.ts";

const GENERATE = "tinker generate service cart";

const CART = [
  "import { Injectable, signal } from \"@tinker/core\";",
  "",
  "@Injectable({ providedIn: \"root\" })",
  "export class CartService {",
  "  readonly items = signal<readonly string[]>([]);",
  "",
  "  add(item: string): void {",
  "    this.items.update((items) => [...items, item]);",
  "  }",
  "}",
].join("\n");

const CART_BUTTON = [
  "import { Component, inject } from \"@tinker/core\";",
  "import { CartService } from \"../cart/cart.ts\";",
  "",
  "@Component({",
  "  selector: \"app-cart-button\",",
  "  template: `<button (click)=\"add()\">Add apple ({{ cart.items().length }})</button>`,",
  "})",
  "export class CartButtonComponent {",
  "  readonly cart = inject(CartService);",
  "",
  "  add(): void {",
  "    this.cart.add(\"apple\");",
  "  }",
  "}",
].join("\n");

const COMPONENT_STORE = [
  "import { Component, inject, Injectable, signal } from \"@tinker/core\";",
  "",
  "@Injectable()",
  "export class CounterStore {",
  "  readonly count = signal(0);",
  "}",
  "",
  "@Component({",
  "  selector: \"app-counter\",",
  "  template: `<p i18n>{{ store.count() }}</p>`,",
  "  providers: [CounterStore],",
  "})",
  "export class CounterComponent {",
  "  readonly store = inject(CounterStore);",
  "}",
].join("\n");

const CONFIG = [
  "// src/config.ts",
  "import { InjectionToken } from \"@tinker/core\";",
  "",
  "export const API_URL = new InjectionToken<string>(\"API_URL\");",
].join("\n");

const MAIN = [
  "// src/main.ts",
  "import { bootstrap, provide } from \"@tinker/core\";",
  "import { App } from \"./app.ts\";",
  "import { API_URL } from \"./config.ts\";",
  "",
  "bootstrap(App, {",
  "  providers: [provide(API_URL, { useValue: \"https://api.example.com\" })],",
  "});",
].join("\n");

const READ_TOKEN = [
  "import { Component, inject } from \"@tinker/core\";",
  "import { API_URL } from \"../config.ts\";",
  "",
  "@Component({",
  "  selector: \"app-status\",",
  "  template: `<p i18n>Calling {{ apiUrl }}</p>`,",
  "})",
  "export class StatusComponent {",
  "  readonly apiUrl = inject(API_URL);",
  "}",
].join("\n");

const LOGGER = [
  "import { Injectable, provide } from \"@tinker/core\";",
  "",
  "export abstract class Logger {",
  "  abstract log(message: string): void;",
  "}",
  "",
  "@Injectable()",
  "export class ConsoleLogger extends Logger {",
  "  log(message: string): void {",
  "    console.info(message);",
  "  }",
  "}",
  "",
  "// Given to bootstrap, in providers: a component that asks for Logger gets a ConsoleLogger.",
  "export const LOGGER_PROVIDER = provide(Logger, { useClass: ConsoleLogger });",
].join("\n");

const TICKER = [
  "import { Injectable, signal } from \"@tinker/core\";",
  "import type { OnDestroy } from \"@tinker/core\";",
  "",
  "@Injectable({ providedIn: \"root\" })",
  "export class TickerService implements OnDestroy {",
  "  readonly ticks = signal(0);",
  "  private readonly id = setInterval(() => this.ticks.update((n) => n + 1), 1000);",
  "",
  "  onDestroy(): void {",
  "    clearInterval(this.id);",
  "  }",
  "}",
].join("\n");

const SERVICE_TEST = [
  "import { expect, test } from \"vitest\";",
  "import { CartService } from \"./cart.ts\";",
  "",
  "test(\"adding an item lists it\", () => {",
  "  const cart = new CartService();",
  "  cart.add(\"apple\");",
  "  expect(cart.items()).toEqual([\"apple\"]);",
  "});",
].join("\n");

@Component({
  selector: "tk-services-and-injection",
  template: `
    <article class="chapter">
      <p class="eyebrow" i18n>Guides · Chapter 3</p>
      <h1 i18n>Services and injection</h1>
      <p class="lede" i18n>
        A service holds state or logic that components share. A component gets a service with
        the inject function, and never creates one itself. The first section is the simplest use;
        the rest covers where a service lives, and how to configure one.
      </p>

      <h2 i18n>The simplest use</h2>
      <p i18n>
        Run <code>tinker generate service</code> with a name. It writes a class with the name and
        the word Service, in <code>src/cart/cart.ts</code>. Add its state and its methods:
      </p>
      <tk-code-block [code]="generate"></tk-code-block>
      <tk-code-block [code]="cart"></tk-code-block>
      <p i18n>
        A component reads the service in a field, with <code>inject</code>. The component then
        uses the service's state and methods:
      </p>
      <tk-code-block [code]="cartButton"></tk-code-block>
      <p class="note" i18n>
        The service is provided in the root of the app, so there is one cart for every component
        that injects it. Services are not added to any component's imports, so the generator does
        not register them.
      </p>

      <h2 i18n>Where a service lives</h2>
      <p i18n>
        The generated service is provided in the root, as its decorator says. That is the
        common case: one instance for the whole app. A service with no root setting is provided
        only where it is listed, in a component's <code>providers</code>. Each instance of that
        component then gets its own copy, and its children share it. The counter in the example
        app works this way, so each counter has its own count:
      </p>
      <tk-code-block [code]="componentStore"></tk-code-block>

      <h2 i18n>Configuration: tokens and providers</h2>
      <p i18n>
        Not every value is a class. A configuration value, such as the address of a server, has
        an <code>InjectionToken</code>, which is the key that inject reads. The app gives it a
        value once, in the providers it passes to <code>bootstrap</code>, with
        <code>provide</code>:
      </p>
      <tk-code-block [code]="config"></tk-code-block>
      <tk-code-block [code]="main"></tk-code-block>
      <p i18n>A component reads the value with inject, like a service:</p>
      <tk-code-block [code]="readToken"></tk-code-block>
      <p i18n>
        The recipe given to <code>provide</code> says where the value comes from. Besides
        <code>useValue</code>, it can be <code>useClass</code>, to create a class,
        <code>useFactory</code>, to call a function, or <code>useExisting</code>, to use another
        token. A token can also be an abstract class. A component that asks for the abstract class
        gets whichever class the app provides for it:
      </p>
      <tk-code-block [code]="logger"></tk-code-block>

      <h2 i18n>Cleanup</h2>
      <p i18n>
        A service that starts something, such as a timer, stops it in an <code>onDestroy</code>
        method. The injector that created the service calls that method when it is destroyed. The
        service implements the OnDestroy type, so the compiler checks that the method is there:
      </p>
      <tk-code-block [code]="ticker"></tk-code-block>

      <h2 i18n>Testing a service</h2>
      <p i18n>
        A service that does not inject anything is a plain class, so a test can create it with
        <code>new</code>, as this test does:
      </p>
      <tk-code-block [code]="serviceTest"></tk-code-block>
    </article>
  `,
  imports: [CodeBlock],
})
export class ServicesAndInjection {
  readonly generate = GENERATE;
  readonly cart = CART;
  readonly cartButton = CART_BUTTON;
  readonly componentStore = COMPONENT_STORE;
  readonly config = CONFIG;
  readonly main = MAIN;
  readonly readToken = READ_TOKEN;
  readonly logger = LOGGER;
  readonly ticker = TICKER;
  readonly serviceTest = SERVICE_TEST;
}
