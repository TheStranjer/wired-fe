/**
 * When the connected window's impressions are taken and sent (decision 28):
 * what is on screen is sampled every second and whenever the scrollback
 * reports, and what the tracker collected is sent once a minute, when the page
 * is hidden, and when the window closes or stops learning. Sending is best
 * effort: a failed batch is dropped, and a 403, the consent having changed
 * elsewhere, stops that account's sending until the page is loaded again.
 */

import { useCallback, useEffect, useRef } from 'react';

import type { StoredAccount } from '../../accounts/accountStore';
import { type Impression, postImpressions } from '../../api/endpoints/connectedImpressions';
import type { ImpressionTracker } from '../../state/impressionTracker';
import { type Dispatch, useAppDispatch } from '../../state/StateContext';
import type { ScrollTracking } from '../../ui/useScrollTracking';

/** How often what is on screen is sampled. */
const SAMPLE_MS = 1000;

/** How often the collected impressions are sent. */
const UPLOAD_MS = 60_000;

/**
 * The accounts the server refused, per app and so per page load: kept outside
 * the window, which is mounted again after every desktop switch.
 */
const refusals = new WeakMap<Dispatch, Set<string>>();

/** What the scrollback shows before it has reported anything. */
function nothingVisible(): readonly string[] {
  return [];
}

/** The refused accounts of the app behind {@link dispatch}. */
function refusedBy(dispatch: Dispatch): Set<string> {
  const refused = refusals.get(dispatch) ?? new Set<string>();
  refusals.set(dispatch, refused);
  return refused;
}

/** Sends {@link items}, if there are any and the account has not been refused. */
async function upload(
  account: StoredAccount,
  items: readonly Impression[],
  refused: Set<string>,
): Promise<void> {
  if (items.length === 0 || refused.has(account.key)) {
    return;
  }
  const answer = await postImpressions(account, items);
  if (!answer.ok && answer.error.kind === 'http' && answer.error.status === 403) {
    refused.add(account.key);
  }
}

/**
 * Feeds {@link tracker} every second while {@link isActive}, and answers the
 * scrollback's report, which keeps how to ask what is visible and samples at
 * once.
 */
export function useSampling(
  tracker: ImpressionTracker,
  isActive: boolean,
  isAttending: boolean,
): ScrollTracking['onSeen'] {
  const attendingRef = useRef(isAttending);
  const visibleRef = useRef(nothingVisible);

  useEffect(() => {
    attendingRef.current = isAttending;
  }, [isAttending]);

  const sample = useCallback(() => {
    tracker.sample(visibleRef.current(), attendingRef.current, Date.now());
  }, [tracker]);

  useEffect(() => {
    if (!isActive) {
      return;
    }
    const timer = setInterval(sample, SAMPLE_MS);
    return () => {
      clearInterval(timer);
    };
  }, [isActive, sample]);

  return useCallback(
    (_cause, visibleEntries) => {
      visibleRef.current = visibleEntries;
      sample();
    },
    [sample],
  );
}

/** Sends what {@link tracker} collected as {@link account}; nothing while it is null. */
export function useUploads(tracker: ImpressionTracker, account: StoredAccount | null): void {
  const dispatch = useAppDispatch();

  useEffect(() => {
    if (account === null) {
      return;
    }
    const flush = (): void => {
      void upload(account, tracker.drain(), refusedBy(dispatch));
    };
    const flushWhenHidden = (): void => {
      if (document.visibilityState === 'hidden') {
        flush();
      }
    };
    const timer = setInterval(flush, UPLOAD_MS);
    document.addEventListener('visibilitychange', flushWhenHidden);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', flushWhenHidden);
      flush();
    };
  }, [account, tracker, dispatch]);
}
