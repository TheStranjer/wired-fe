/**
 * When the unread counts are taken again (decision 22): once per account on
 * sign-in, on demand, and as its notifications place advances. A page's count
 * is recomputed in place; a server's is asked for again, at most once per 30 s
 * per account. Only the newest answer of an account is kept.
 */
import type { PlaceReach } from './placeKeeper';
import { countUnread, type SourceDeps } from './unreadSources';
import { type After, timeoutAfter } from '../api/streamTimer';

/** The least time between two refetches an advancing place asks for. */
export const REFETCH_MS = 30_000;

/** The time and a one-shot timer, both injectable. */
export type TrackerClock = { readonly after: After; readonly now: () => number };

/** The real ones. */
export const REAL_TRACKER_CLOCK: TrackerClock = { after: timeoutAfter, now: () => Date.now() };

/** What the tracker needs on top of counting. */
type TrackerDeps = SourceDeps & TrackerClock;

/** One account's fetches. */
type Fetches = {
  /** When the last one started. */
  at: number;
  /** How many have started; an answer to an older one is dropped. */
  started: number;
  /** Cancels the waiting refetch; null when none waits. */
  cancel: (() => void) | null;
};

/** The tracker's state. */
type Desk = { readonly deps: TrackerDeps; readonly accounts: Map<string, Fetches> };

/** Count the account now, in place of any refetch still waiting. */
async function fetchNow(desk: Desk, accountKey: string): Promise<void> {
  const fetches = desk.accounts.get(accountKey) ?? { at: 0, started: 0, cancel: null };
  desk.accounts.set(accountKey, fetches);
  fetches.cancel?.();
  fetches.cancel = null;
  fetches.at = desk.deps.now();
  fetches.started += 1;
  const asked = fetches.started;
  const unread = await countUnread(desk.deps, accountKey);
  if (unread !== null && asked === fetches.started && desk.accounts.get(accountKey) === fetches) {
    desk.deps.refresh.dispatch({ type: 'unreadCounted', accountKey, unread });
  }
}

/** Count the account again, no sooner than {@link REFETCH_MS} after the last time. */
function refetch(desk: Desk, accountKey: string): void {
  const fetches = desk.accounts.get(accountKey);
  if (fetches?.cancel !== null) {
    return;
  }
  const wait = fetches.at + REFETCH_MS - desk.deps.now();
  if (wait <= 0) {
    void fetchNow(desk, accountKey);
    return;
  }
  fetches.cancel = desk.deps.after(() => {
    fetches.cancel = null;
    void fetchNow(desk, accountKey);
  }, wait);
}

/**
 * The account's notifications place advanced: `local` is the reader's, which a
 * page's count answers at once; `server` is the marker the server now holds,
 * which its own counts answer.
 */
function advanced(desk: Desk, accountKey: string, reach: PlaceReach): void {
  const { refresh, places } = desk.deps;
  const source = refresh.getState().unread.get(accountKey)?.source;
  if (reach === 'server') {
    if (source !== 'page') {
      refetch(desk, accountKey);
    }
    return;
  }
  const place = places.get(accountKey, 'notifications');
  if (place !== undefined) {
    refresh.dispatch({ type: 'unreadRead', accountKey, place });
  }
}

/** Cancel every waiting refetch. */
function stop(desk: Desk): void {
  for (const fetches of desk.accounts.values()) {
    fetches.cancel?.();
    fetches.cancel = null;
  }
}

/** The counting of every account. */
export type UnreadTracker = {
  /** These accounts are signed in and ready: count the new ones, forget the gone. */
  readonly signedIn: (accountKeys: readonly string[]) => void;
  /** Count these accounts now. */
  readonly refresh: (accountKeys: readonly string[]) => void;
  readonly advanced: (accountKey: string, reach: PlaceReach) => void;
  readonly stop: () => void;
};

/** A tracker that has counted nobody yet. */
export function createUnreadTracker(deps: TrackerDeps): UnreadTracker {
  const desk: Desk = { deps, accounts: new Map() };
  const refresh = (accountKeys: readonly string[]): void => {
    for (const accountKey of accountKeys) {
      void fetchNow(desk, accountKey);
    }
  };
  return {
    signedIn: (accountKeys) => {
      for (const [accountKey, fetches] of desk.accounts) {
        if (!accountKeys.includes(accountKey)) {
          fetches.cancel?.();
          desk.accounts.delete(accountKey);
        }
      }
      refresh(accountKeys.filter((accountKey) => !desk.accounts.has(accountKey)));
    },
    refresh,
    advanced: (accountKey, reach) => {
      advanced(desk, accountKey, reach);
    },
    stop: () => {
      stop(desk);
    },
  };
}
