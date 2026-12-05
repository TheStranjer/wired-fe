/**
 * Which of two timeline entry or notification ids is newer (decision 22).
 * Mastodon and Wired ids are numbers written as strings, so a longer one is
 * newer; Pleroma and Akkoma FlakeIds have one length and sort as text.
 */

/** Negative when `a` is older than `b`, positive when newer, 0 when they are one id. */
export function compareIds(a: string, b: string): number {
  if (a.length !== b.length) {
    return a.length - b.length;
  }
  if (a === b) {
    return 0;
  }
  return a < b ? -1 : 1;
}
