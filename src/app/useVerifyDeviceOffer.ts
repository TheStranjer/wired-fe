/**
 * Offers to verify this device (WFE-396): when the cross-signing of an account
 * with a Matrix session becomes `needsVerification` (the account has keys this
 * device does not hold, WFE-384), its `verifyDevice` window opens, where the
 * reader's placement settings say (a float unless they changed it) without
 * taking focus. It is an offer: nothing is forced, it is made once per page load
 * (WFE-409), and the window closes like any other.
 * `/verifysession` opens it again.
 */

import { useEffect, useRef } from 'react';

import { onCrossSigningChange } from '../matrix/crypto/crossSigningStore';
import { claimOffer } from '../matrix/crypto/offers';
import type { AppState } from '../state/appState';
import { resolvePlacement } from '../state/placement';
import { matrixMediaSession } from '../state/roomWindow';
import { useAppDispatch, useAppState } from '../state/StateContext';
import { verifyDeviceWindowOpen } from '../state/verifyDeviceWindow';

/** Keeps the accounts whose cross-signing needs verification being offered it. */
export function useVerifyDeviceOffer(): void {
  const state = useAppState();
  const dispatch = useAppDispatch();
  const stateRef = useRef<AppState>(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);
  useEffect(
    () =>
      onCrossSigningChange((accountKey, change) => {
        if (
          change !== 'needsVerification' ||
          matrixMediaSession(stateRef.current, accountKey) === null ||
          !claimOffer('verifyDevice', accountKey)
        ) {
          return;
        }
        dispatch({
          type: 'openPlaced',
          action: verifyDeviceWindowOpen(accountKey),
          placement: resolvePlacement(stateRef.current.settings, 'verifyDevice', null),
          quiet: true,
        });
      }),
    [dispatch],
  );
}
