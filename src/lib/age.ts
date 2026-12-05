/**
 * How old a moment is, as cards say it (decision 15): `now`, then whole
 * seconds, minutes, hours and days, and after a week the date. A port of Wired
 * Droid's `RelativeTime`. Pure; the words are `format.age_*` messages and the
 * rendering is src/ui/Age.
 */

/** The unit an age is told in; `now` and `date` carry no amount. */
export type AgeUnit = 'now' | 'seconds' | 'minutes' | 'hours' | 'days' | 'date';

/** An age as a unit and how many whole ones of it have passed. */
export type AgeParts = { readonly unit: AgeUnit; readonly amount: number };

const SECOND_MS = 1000;
const MINUTE_MS = 60 * SECOND_MS;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

/** Under this much elapsed, a moment is `now`. */
const NOW_UNDER_MS = 5 * SECOND_MS;

/** The counted units, smallest first: each is used under its limit, in whole ones of its size. */
const STEPS = [
  { unit: 'seconds', under: MINUTE_MS, size: SECOND_MS },
  { unit: 'minutes', under: HOUR_MS, size: MINUTE_MS },
  { unit: 'hours', under: DAY_MS, size: HOUR_MS },
  { unit: 'days', under: 7 * DAY_MS, size: DAY_MS },
] as const;

/** The age of {@link then} at {@link now}; a moment in the future counts as now. */
export function ageParts(then: Date, now: Date): AgeParts {
  const elapsed = Math.max(0, now.getTime() - then.getTime());
  if (elapsed < NOW_UNDER_MS) {
    return { unit: 'now', amount: 0 };
  }
  const step = STEPS.find(({ under }) => elapsed < under);
  return step === undefined
    ? { unit: 'date', amount: 0 }
    : { unit: step.unit, amount: Math.floor(elapsed / step.size) };
}
