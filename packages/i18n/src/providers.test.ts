import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { Component, Injector, inject, runInInjectionContext } from "@tinker/core";
import { TestBed } from "@tinker/testing";
import { Formatter, IntlFormatter } from "./formatter.ts";
import { LOCALE_ID } from "./locale.ts";
import { NumberPipe } from "./pipes.ts";
import { i18nProviders } from "./providers.ts";

/** A formatter in a house style: every number reads "house". */
class HouseFormatter extends Formatter {
  number(): string {
    return "house";
  }

  date(): string {
    return "house";
  }

  currency(): string {
    return "house";
  }
}

@Component({
  selector: "tk-number",
  template: "{{ 2 | number }}",
  imports: [NumberPipe],
})
class OneNumber {}

describe("i18nProviders", () => {
  beforeEach(() => {
    (globalThis as { __TINKER_LOCALE__?: unknown }).__TINKER_LOCALE__ = "fr-FR";
  });

  afterEach(() => {
    delete (globalThis as { __TINKER_LOCALE__?: unknown }).__TINKER_LOCALE__;
  });

  test("the locale is the one the build set", () => {
    const { injector } = Injector.create({ providers: [...i18nProviders()] });
    expect(runInInjectionContext(injector, () => inject(LOCALE_ID)))
      .toBe("fr-FR");
  });

  test("the formatter is the Intl default", () => {
    const { injector } = Injector.create({ providers: [...i18nProviders()] });
    expect(runInInjectionContext(injector, () => inject(Formatter)))
      .toBeInstanceOf(IntlFormatter);
  });

  test("the formatter the app gives replaces the default, for the pipes too", () => {
    const fixture = TestBed.providers(...i18nProviders({ formatter: HouseFormatter }))
      .component(OneNumber)
      .build();
    expect(fixture.root.text())
      .toBe("house");
    fixture.destroy();
  });

  test("without a build locale, the locale is the browser's", () => {
    delete (globalThis as { __TINKER_LOCALE__?: unknown }).__TINKER_LOCALE__;
    const { injector } = Injector.create({ providers: [...i18nProviders()] });
    expect(runInInjectionContext(injector, () => inject(LOCALE_ID)))
      .toBe(globalThis.navigator?.language ?? "en");
  });
});
