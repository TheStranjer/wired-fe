/**
 * The presence WiredFE sends for the reader (WFE-378): the `set_presence` of
 * every `/sync`, and the manual `/away` that holds it at `unavailable`. The
 * reader is `online` while the page is visible and they used it in the last
 * five minutes, `unavailable` otherwise, and `offline` when they chose not to
 * share their activity (`matrixShareActivity`). Pure but for the away set,
 * which remembers per account that `/away` has been said and `/back` has not.
 */
import type { PresenceState } from '../api/matrix/presence';

/** How long the reader may leave the page alone before they count as away. */
export const IDLE_LIMIT_MS = 5 * 60 * 1000;

/** What the page knows of the reader's attention. */
export type Activity = {
  /** Whether the page is visible (the Page Visibility API). */
  readonly visible: () => boolean;
  /** How long ago the reader last used the page, in milliseconds. */
  readonly idleMs: () => number;
};

/** The accounts whose reader said `/away` and has not said `/back`. */
const AWAY = new Set<string>();

/** Remembers that {@link accountKey}'s reader is away (or back); the loop keeps `unavailable` while they are. */
export function setAway(accountKey: string, away: boolean): void {
  if (away) {
    AWAY.add(accountKey);
  } else {
    AWAY.delete(accountKey);
  }
}

/** Whether {@link accountKey}'s reader said `/away` and has not said `/back`. */
export function isAway(accountKey: string): boolean {
  return AWAY.has(accountKey);
}

/**
 * The `set_presence` for an account: `offline` when the reader shares no
 * activity, `unavailable` while they are {@link away} or the page is hidden or
 * idle, else `online`. No {@link activity} (the page is not watched yet) reads
 * as active.
 */
export function outgoingPresence(
  share: boolean,
  away: boolean,
  activity: Activity | null,
): PresenceState {
  if (!share) {
    return 'offline';
  }
  if (away) {
    return 'unavailable';
  }
  const active = activity === null || (activity.visible() && activity.idleMs() < IDLE_LIMIT_MS);
  return active ? 'online' : 'unavailable';
}
