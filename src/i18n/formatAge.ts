/**
 * How long ago something happened, in words of a language (decision 19), on
 * `Intl.RelativeTimeFormat`: "3 minutes ago", "yesterday". One formatter is
 * built per language, then reused.
 */

/** The formatters built so far, by language. */
const formatters = new Map<string, Intl.RelativeTimeFormat>();

/** The units from the largest down, each with the milliseconds it holds. */
const UNITS = [
  ['day', 86_400_000],
  ['hour', 3_600_000],
  ['minute', 60_000],
] as const;

/** The formatter of {@link locale}, built on first use. */
function formatterOf(locale: string): Intl.RelativeTimeFormat {
  const held = formatters.get(locale);
  if (held !== undefined) {
    return held;
  }
  const made = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  formatters.set(locale, made);
  return made;
}

/**
 * {@link then} as it reads at {@link now} (both ms since the epoch) in
 * {@link locale}, in whole days, hours or minutes, whichever is the largest
 * that fits; under a minute is "now". A moment in the future reads as now.
 */
export function formatAge(locale: string, now: number, then: number): string {
  const elapsed = Math.max(0, now - then);
  const unit = UNITS.find(([, size]) => elapsed >= size);
  const [name, size] = unit ?? (['second', 1_000] as const);
  return formatterOf(locale).format(unit === undefined ? 0 : -Math.floor(elapsed / size), name);
}
