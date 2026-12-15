/**
 * Opens the active account's default timeline once, on a desk that had no
 * saved layout (WFE-502, decision 28): while `defaultTimelinePending` is set,
 * it waits until the account's instance is detected and, on a Connected
 * server, its consent is known (or has been waited for, ./defaultTimelineReady),
 * then hands over to ./openDefaultTimeline, which opens the window and clears
 * the flag. A restored desk never sets it.
 */

import { useEffect, useRef, useState } from 'react';

import { CONSENT_WAIT_MS, readiness } from './defaultTimelineReady';
import { openDefaultTimeline } from './openDefaultTimeline';
import { activeAccount, capabilitiesFor } from '../state/selectors';
import { useAppDispatch, useAppState } from '../state/StateContext';

/** Waits for what the default timeline needs, then opens it, once per page load. */
export function useDefaultTimeline(): void {
  const state = useAppState();
  const dispatch = useAppDispatch();
  const startedRef = useRef(false);
  const sinceRef = useRef<number | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const account = activeAccount(state);
    if (account === null || !state.defaultTimelinePending || startedRef.current) {
      return undefined;
    }
    const now = Date.now();
    if (sinceRef.current === null && capabilitiesFor(state, account.key) !== null) {
      sinceRef.current = now;
    }
    const since = sinceRef.current ?? now;
    if (readiness(state, account.key, { now, since }) === 'ready') {
      startedRef.current = true;
      void openDefaultTimeline(account, state, dispatch);
      return undefined;
    }
    const timer = setTimeout(
      () => {
        setTick(tick + 1);
      },
      since + CONSENT_WAIT_MS - now,
    );
    return () => {
      clearTimeout(timer);
    };
  }, [state, dispatch, tick]);
}
