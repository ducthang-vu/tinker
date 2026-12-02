import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { Component } from "@tinker/core";
import { TestBed } from "@tinker/testing";
import { CurrencyPipe, DatePipe, NumberPipe } from "./pipes.ts";
import { i18nProviders } from "./providers.ts";

/** A component that shows its template, with the three pipes in its imports. */
@Component({
  selector: "tk-prices",
  template: "{{ 1234.5 | number }}|{{ 1.25 | number({ maximumFractionDigits: 1 }) }}"
    + "|{{ 12.5 | currency(\"EUR\") }}|{{ day | date({ dateStyle: \"medium\", timeZone: \"UTC\" }) }}",
  imports: [NumberPipe, CurrencyPipe, DatePipe],
})
class Prices {
  protected readonly day = new Date(Date.UTC(2026, 0, 2));
}

describe("the pipes in a template", () => {
  beforeEach(() => {
    (globalThis as { __TINKER_LOCALE__?: unknown }).__TINKER_LOCALE__ = "en-US";
  });

  afterEach(() => {
    delete (globalThis as { __TINKER_LOCALE__?: unknown }).__TINKER_LOCALE__;
  });

  test("number, date and currency format in the locale of the build", () => {
    const fixture = TestBed.providers(...i18nProviders())
      .component(Prices)
      .build();
    expect(fixture.root.text())
      .toBe("1,234.5|1.3|€12.50|Jan 2, 2026");
    fixture.destroy();
  });
});
