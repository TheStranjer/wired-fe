/**
 * When each account's unread notifications are counted again (decision 22): on
 * sign-in and app start, as the notifications place advances, on return to the
 * tab after two minutes hidden, on `online`, and every 5 minutes for the
 * accounts whose stream is not open. A streamed arrival is counted by the
 * stream itself (src/views/streamEntry).
 */
import { useEffect, useState } from 'react';

import type { ProfileStorage } from '../capabilities/profileCache';
import type { PlaceStore } from '../lib/placeTimeline';
import type { AppState } from '../state/appState';
import { useRefreshDeps } from '../state/RefreshContext';
import { useAppState } from '../state/StateContext';
import {
  createUnreadTracker,
  REAL_TRACKER_CLOCK,
  type TrackerClock,
  type UnreadTracker,
} from '../state/unreadTracker';
import { intervalScheduler, type Scheduler } from '../views/pollFallback';
import { useReadingPlaces } from '../views/ReadingPlaces';
import { RESUME_AFTER_MS } from '../views/useFilters';

/** How often the accounts without an open stream are counted. */
export const UNREAD_POLL_MS = 5 * 60 * 1000;

/** The time, the one-shot timer and the repeating one. */
type UnreadClock = TrackerClock & { readonly schedule: Scheduler };

/** The real clock. */
const REAL_CLOCK: UnreadClock = { ...REAL_TRACKER_CLOCK, schedule: intervalScheduler };

/** What the counting needs; every part must keep its identity between renders. */
type UnreadDeps = {
  readonly places: PlaceStore;
  readonly profiles: ProfileStorage;
  readonly clock?: UnreadClock;
};

/** The accounts that can be counted: instance known, token not refused. */
function countable(state: Pick<AppState, 'accounts' | 'profiles' | 'expired'>): readonly string[] {
  return state.accounts
    .filter((account) => state.profiles.has(account.origin) && !state.expired.has(account.key))
    .map((account) => account.key);
}

/** What the triggers act on. */
type Watched = {
  readonly tracker: UnreadTracker;
  readonly getState: () => AppState;
  readonly clock: UnreadClock;
};

/** Count on resume, on `online` and on the poll; the returned function stops it all. */
function watchTriggers({ tracker, getState, clock }: Watched): () => void {
  let hiddenAt: number | null = null;
  const all = (): void => {
    tracker.refresh(countable(getState()));
  };
  const onVisibility = (): void => {
    if (document.visibilityState === 'hidden') {
      hiddenAt = clock.now();
      return;
    }
    if (hiddenAt !== null && clock.now() - hiddenAt >= RESUME_AFTER_MS) {
      all();
    }
    hiddenAt = null;
  };
  const stopPoll = clock.schedule(() => {
    const state = getState();
    tracker.refresh(countable(state).filter((key) => !state.streaming.has(key)));
  }, UNREAD_POLL_MS);
  window.addEventListener('online', all);
  document.addEventListener('visibilitychange', onVisibility);
  return () => {
    stopPoll();
    window.removeEventListener('online', all);
    document.removeEventListener('visibilitychange', onVisibility);
    tracker.stop();
  };
}

/** Keep every signed-in account's unread notification count. */
export function useUnreadCounts({ places, profiles, clock = REAL_CLOCK }: UnreadDeps): void {
  const refresh = useRefreshDeps();
  const { accounts, profiles: instances, expired } = useAppState();
  const keeper = useReadingPlaces()?.keeper;
  const [tracker] = useState(() =>
    createUnreadTracker({ refresh, places, profiles, after: clock.after, now: clock.now }),
  );

  useEffect(() => {
    tracker.signedIn(countable({ accounts, profiles: instances, expired }));
  }, [tracker, accounts, instances, expired]);

  useEffect(
    () => watchTriggers({ tracker, getState: refresh.getState, clock }),
    [tracker, refresh, clock],
  );

  useEffect(() => keeper?.watch(tracker.advanced), [tracker, keeper]);
}
