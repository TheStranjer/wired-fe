/**
 * The `listenMaxAge` setting (decision 23): the oldest listen a card still
 * shows, written `30m`, `5h` or `2d` with 1 to 99 of the unit. Pure.
 */
import * as v from 'valibot';

/** The units a max age counts in, with the letter and the milliseconds of each. */
const UNITS = {
  minutes: { letter: 'm', ms: 60_000 },
  hours: { letter: 'h', ms: 3_600_000 },
  days: { letter: 'd', ms: 86_400_000 },
} as const;

const UNIT_NAMES = ['minutes', 'hours', 'days'] as const;

/** The oldest listen shown, as an amount of one unit. */
export type ListenMaxAge = {
  /** A whole number from 1 to 99. */
  readonly amount: number;
  readonly unit: keyof typeof UNITS;
};

/** Two days. */
export const DEFAULT_LISTEN_MAX_AGE: ListenMaxAge = { amount: 2, unit: 'days' };

/** A stored max age. */
export const ListenMaxAgeSchema: v.GenericSchema<unknown, ListenMaxAge> = v.object({
  amount: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(99)),
  unit: v.picklist(UNIT_NAMES),
});

/** The max age `word` writes, or null when it writes none. */
export function parseListenMaxAge(word: string): ListenMaxAge | null {
  const match = /^([1-9]\d?)([mhd])$/u.exec(word);
  const unit = UNIT_NAMES.find((name) => UNITS[name].letter === match?.[2]);
  return unit === undefined ? null : { amount: Number(match?.[1]), unit };
}

/** `age` as `/set` writes it. */
export function formatListenMaxAge(age: ListenMaxAge): string {
  return `${String(age.amount)}${UNITS[age.unit].letter}`;
}

/** `age` in milliseconds. */
export function listenMaxAgeMs(age: ListenMaxAge): number {
  return age.amount * UNITS[age.unit].ms;
}
