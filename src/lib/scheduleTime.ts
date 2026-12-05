/**
 * The times of scheduled posts (decision 24), as pure arithmetic: the earliest
 * one allowed, and reading what a reader typed. A date and time is the
 * reader's local one; `+30m`, `+2h` and `+1d` count from now.
 */

const MINUTE_MS = 60_000;

/** How far ahead a post has to be scheduled; Mastodon refuses anything closer. */
const LEAD_MS = 5 * MINUTE_MS;

/** A local date and time, `2026-12-05 10:00`, or with the `T` a `datetime-local` input writes. */
const ABSOLUTE = /^\d{4}-\d{2}-\d{2}(?:\s+|T)\d{2}:\d{2}$/u;

/** A span from now: a number and its unit. */
const RELATIVE = /^\+(\d+)([mhd])$/u;

/** The milliseconds of each unit. */
const UNITS: Readonly<Record<string, number>> = {
  m: MINUTE_MS,
  h: 60 * MINUTE_MS,
  d: 24 * 60 * MINUTE_MS,
};

/** The whole minute at or after {@link time}. */
function ceilMinute(time: number): Date {
  return new Date(Math.ceil(time / MINUTE_MS) * MINUTE_MS);
}

/** The earliest time a post may be scheduled for: five minutes on, rounded up to a whole minute. */
export function earliestSchedule(now: Date): Date {
  return ceilMinute(now.getTime() + LEAD_MS);
}

/** {@link date} as a `datetime-local` input holds it: local, `2026-12-05T10:00`. */
export function localInputValue(date: Date): string {
  const two = (value: number): string => String(value).padStart(2, '0');
  const day = `${String(date.getFullYear())}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
  return `${day}T${two(date.getHours())}:${two(date.getMinutes())}`;
}

/** The local moment {@link text} writes; null when no calendar has it. */
function absolute(text: string): Date | null {
  const written = text.replace(/\s+/u, 'T');
  const date = new Date(written);
  // A day the month lacks either fails or rolls over; both read back differently.
  return localInputValue(date) === written ? date : null;
}

/** The moment {@link text} names, seen from {@link now}; null when it is not a time. */
export function parseScheduleTime(text: string, now: Date): Date | null {
  const word = text.trim();
  if (ABSOLUTE.test(word)) {
    return absolute(word);
  }
  const [, count, unit = ''] = RELATIVE.exec(word) ?? [];
  const span = Number(count) * (UNITS[unit] ?? Number.NaN);
  const date = ceilMinute(now.getTime() + span);
  return Number.isNaN(date.getTime()) ? null : date;
}
