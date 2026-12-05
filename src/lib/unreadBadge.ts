/**
 * The unread notification badge as text (decision 22): `(3)`, or `(40+)` when
 * the count is only known to be at least that, shown the same wherever an
 * account is listed.
 */

/** The badge of `count` unread, `capped` when there may be more; null at 0. */
export function unreadBadge(count: number, capped: boolean): string | null {
  return count > 0 ? `(${String(count)}${capped ? '+' : ''})` : null;
}
