# @tinker/i18n

Formatting and locale for Tinker apps: the numbers, dates and currency amounts a template shows,
in the app's locale.

```ts
import { CurrencyPipe, DatePipe, i18nProviders, NumberPipe } from "@tinker/i18n";

@Component({
  selector: "app-price",
  template: "{{ total() | currency(\"EUR\") }} on {{ day() | date({ dateStyle: \"medium\" }) }}",
  imports: [CurrencyPipe, DatePipe],
})
class Price { /* … */ }

bootstrap(App, { providers: [...i18nProviders()] });
```

- `LOCALE_ID` is the app's locale. A build made for one locale (`tinker build`, with `i18n` in
  tinker.json) sets it; otherwise it is the browser's language.
- `Formatter` formats the values. `IntlFormatter` is the default. Pass a subclass as
  `i18nProviders({ formatter: HouseFormatter })` to change how values are shown.
- The pipes are template functions: `number`, `date` and `currency`. A component lists them in
  `imports`.
- `pluralCategory(count, locale)` gives the CLDR plural category of a count in a locale (`one`,
  `few`, `other`, and so on), by `Intl.PluralRules`. It is the rule a plural message is chosen by.

Translated text is marked in the templates and built by `@tinker/compiler`; see
[docs/i18n.md](../../docs/i18n.md).
