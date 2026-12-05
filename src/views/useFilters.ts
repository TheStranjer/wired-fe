/**
 * The filter cache (decision 15): each signed-in account's v1 filters, fetched
 * once its instance is known to serve them (on sign-in and on app start), again
 * when the tab comes back after {@link RESUME_AFTER_MS} hidden, and kept in the
 * app state only. A 404 or 501 drops the `filtersV1` flag (decision 5).
 */
import { useEffect, useRef } from 'react';

import type { StoredAccount } from '../accounts/accountStore';
import { listFilters } from '../api/endpoints/filters';
import { hasFeature, withoutFeature } from '../capabilities/capabilities';
import type { InstanceProfile } from '../capabilities/detect';
import { forgetIfUnsupported } from '../capabilities/forgetIfUnsupported';
import type { ProfileStorage } from '../capabilities/profileCache';
import type { AppState } from '../state/appState';
import { type Dispatch, useAppDispatch, useAppState } from '../state/StateContext';

/** How long the tab has to have been hidden for a return to refetch. */
export const RESUME_AFTER_MS = 2 * 60 * 1000;

/** An account whose filters can be asked for. */
type Target = { readonly account: StoredAccount; readonly profile: InstanceProfile };

/** The signed-in accounts whose instance serves v1 filters. */
function targetsOf(state: AppState): readonly Target[] {
  return state.accounts.flatMap((account) => {
    const profile = state.profiles.get(account.origin);
    return profile !== undefined && hasFeature(profile.capabilities, 'filtersV1')
      ? [{ account, profile }]
      : [];
  });
}

/** Where an answer goes. */
type Sink = { readonly dispatch: Dispatch; readonly storage: ProfileStorage };

/** Fetches one account's filters into the app state. */
async function load({ account, profile }: Target, sink: Sink): Promise<void> {
  const answer = await listFilters({ origin: account.origin, token: account.token });
  if (answer.ok) {
    sink.dispatch({ type: 'filters', accountKey: account.key, filters: answer.value });
  } else if (forgetIfUnsupported(sink.storage, profile.origin, answer.error)) {
    const capabilities = withoutFeature(profile.capabilities, 'filtersV1');
    sink.dispatch({ type: 'profile', profile: { ...profile, capabilities } });
  }
}

/** Calls {@link resume} on a return after a long absence; the returned function stops it. */
function watchResume(resume: () => void): () => void {
  let hiddenAt: number | null = null;
  const onVisibility = (): void => {
    if (document.visibilityState === 'hidden') {
      hiddenAt = Date.now();
      return;
    }
    if (hiddenAt !== null && Date.now() - hiddenAt >= RESUME_AFTER_MS) {
      resume();
    }
    hiddenAt = null;
  };
  document.addEventListener('visibilitychange', onVisibility);
  return () => {
    document.removeEventListener('visibilitychange', onVisibility);
  };
}

/**
 * Keeps the filters fetched once {@link ready}. {@link storage}, which must
 * keep its identity between renders, is the profile cache a 404 clears.
 */
export function useFilters(ready: boolean, storage: ProfileStorage): void {
  const dispatch = useAppDispatch();
  const state = useAppState();
  const stateRef = useRef(state);
  const askedRef = useRef(new Set<string>());
  const { accounts, profiles } = state;

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    if (!ready) {
      return;
    }
    for (const target of targetsOf(stateRef.current)) {
      const once = `${target.account.key} ${target.account.token}`;
      if (!askedRef.current.has(once)) {
        askedRef.current.add(once);
        void load(target, { dispatch, storage });
      }
    }
  }, [ready, accounts, profiles, dispatch, storage]);

  useEffect(
    () =>
      watchResume(() => {
        for (const target of targetsOf(stateRef.current)) {
          void load(target, { dispatch, storage });
        }
      }),
    [dispatch, storage],
  );
}
