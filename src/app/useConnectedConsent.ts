/**
 * Learns each signed-in account's Connected consent (decision 28): once the
 * session has started, every account whose instance has the Connected timeline
 * is asked once per page load, and the answer goes into the app state, where
 * `off` hides the Connected commands. A refusal leaves the consent unknown,
 * which hides nothing.
 */

import { useEffect, useRef } from 'react';

import { consentOf } from '../state/connectedConsent';
import { readConnectedConsent } from '../state/connectedConsentRead';
import { sessionHasFeature } from '../state/selectors';
import { useAppDispatch, useAppState } from '../state/StateContext';

/** Asks the instances once {@link ready}, for each account whose consent is unknown. */
export function useConnectedConsent(ready: boolean): void {
  const dispatch = useAppDispatch();
  const state = useAppState();
  const askedRef = useRef(new Set<string>());

  useEffect(() => {
    if (!ready) {
      return;
    }
    const due = state.accounts.filter(
      ({ key }) =>
        !askedRef.current.has(key) &&
        consentOf(state, key) === undefined &&
        sessionHasFeature(state, key, 'connectedTimeline'),
    );
    for (const account of due) {
      askedRef.current.add(account.key);
      void readConnectedConsent(account, dispatch);
    }
  }, [ready, state, dispatch]);
}
