// The plural category of a number in a locale: the CLDR rule that picks which form of a plural
// message the locale uses (`one` for 1 in English, `few` for 2 in Russian, and so on).

/** A plural category: `zero`, `one`, `two`, `few`, `many` or `other`. */
export type PluralCategory = ReturnType<Intl.PluralRules["select"]>;

/**
 * The plural category of a count in a locale, by the CLDR rules that `Intl.PluralRules` holds.
 *
 * @param count The number, such as the items in a list.
 * @param locale The locale, such as `"fr"`.
 * @returns The category of the count in the locale.
 */
export function pluralCategory(count: number, locale: string): PluralCategory {
  return new Intl.PluralRules(locale)
    .select(count);
}
