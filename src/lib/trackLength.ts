/**
 * A track's length as the scrobble form shows and reads it (`m:ss`,
 * `h:mm:ss`). A port of Wired Droid's `TrackLength`. Pure helpers only.
 */

/** Lengths below this are seconds: some scrobblers send seconds, and no listen is under ten seconds long. */
const SECONDS_BELOW = 10_000;

/** The shortest length the scrobble form accepts; anything shorter would be read as seconds. */
export const MIN_LENGTH_MS = 10_000;

/** One part of a typed length: digits and nothing else. */
const DIGITS = /^\d+$/u;

/** Two digits, for every part after the first. */
function twoDigits(value: number): string {
  return String(value).padStart(2, '0');
}

/** {@link ms} as `m:ss`, or `h:mm:ss` from one hour up; part seconds drop. */
export function formatLength(ms: number): string {
  const total = Math.floor(ms / 1000);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor(total / 60) % 60;
  const seconds = twoDigits(total % 60);
  return hours === 0
    ? `${String(minutes)}:${seconds}`
    : `${String(hours)}:${twoDigits(minutes)}:${seconds}`;
}

/**
 * Read `ss`, `m:ss` or `h:mm:ss` into milliseconds. Every part after the first
 * is below 60. Blank or anything else is null.
 */
export function parseLength(text: string): number | null {
  const parts = text.trim().split(':');
  const wellFormed =
    parts.length <= 3 &&
    parts.every((part) => DIGITS.test(part)) &&
    parts.slice(1).every((part) => Number(part) < 60);
  return wellFormed ? parts.reduce((total, part) => total * 60 + Number(part), 0) * 1000 : null;
}

/** Whether the form accepts {@link text}: blank (unknown) or a readable length of at least {@link MIN_LENGTH_MS}. */
export function isValidLength(text: string): boolean {
  const ms = parseLength(text);
  return text.trim() === '' || (ms !== null && ms >= MIN_LENGTH_MS);
}

/** A server's `length` in milliseconds: null when absent, zero or less; read as seconds below 10000. */
export function normalizeLengthMs(length: number | null): number | null {
  if (length === null || length <= 0) {
    return null;
  }
  return length < SECONDS_BELOW ? length * 1000 : length;
}
