/**
 * Keeps the capabilities of a long-lived tab fresh (decision 5): every hour,
 * and whenever the page becomes visible again, each origin with a signed-in
 * account is detected again if its profile is due (../capabilities/redetect).
 * A new profile goes into the app state through the ordinary `profile` action,
 * so everything that reads capabilities follows; nothing is printed.
 */
import { useEffect, useRef } from 'react';

import { appStores } from './stores';
import { redetectInstance } from '../capabilities/detect';
import { type RedetectDeps, createRedetect } from '../capabilities/redetect';
import { useAppDispatch, useAppState } from '../state/StateContext';
import { type Scheduler, intervalScheduler } from '../views/pollFallback';

/** How often the profiles are checked for their age, in milliseconds. */
export const REDETECT_CHECK_MS = 60 * 60 * 1000;

/** What the hook needs: the due check's own needs and the timer. */
export type UseRedetectDeps = RedetectDeps & { readonly schedule: Scheduler };

/** The session cache, the real detection and the real clock and timer. */
function realDeps(): UseRedetectDeps {
  return {
    storage: appStores().profiles,
    detect: redetectInstance,
    now: Date.now,
    schedule: intervalScheduler,
  };
}

/** Runs {@link check} every hour and on return to the tab; the returned function stops both. */
function watch(schedule: Scheduler, check: () => void): () => void {
  const onVisibility = (): void => {
    if (document.visibilityState === 'visible') {
      check();
    }
  };
  const stop = schedule(check, REDETECT_CHECK_MS);
  document.addEventListener('visibilitychange', onVisibility);
  return () => {
    stop();
    document.removeEventListener('visibilitychange', onVisibility);
  };
}

/**
 * Re-detects due instances once {@link ready}, with one timer however the
 * accounts change. {@link deps}, which must keep its identity between renders,
 * lets a test supply the cache, detection, clock and timer.
 */
export function useRedetect(ready: boolean, deps?: UseRedetectDeps): void {
  const dispatch = useAppDispatch();
  const { accounts } = useAppState();
  const accountsRef = useRef(accounts);
  useEffect(() => {
    accountsRef.current = accounts;
  }, [accounts]);

  useEffect(() => {
    if (!ready) {
      return undefined;
    }
    const used = deps ?? realDeps();
    const redetect = createRedetect(used);
    const refresh = async (origin: string): Promise<void> => {
      const profile = await redetect(origin);
      if (profile !== null) {
        dispatch({ type: 'profile', profile });
      }
    };
    return watch(used.schedule, () => {
      for (const origin of new Set(accountsRef.current.map((account) => account.origin))) {
        void refresh(origin);
      }
    });
  }, [ready, deps, dispatch]);
}
