/**
 * Offers recovery when an account can use it (WFE-392): when an account's
 * cross-signing becomes ready and its account data names no default
 * secret-storage key, its `recovery` window opens, where the reader's
 * placement settings say (a float unless they changed it) and without taking
 * focus, and one line in the status window says so. It is an offer: nothing is
 * forced, it is made once per page load (WFE-409), and the window closes like
 * any other. Accounts that already have recovery are left alone.
 */

import { useEffect, useRef } from 'react';

import { t } from '../i18n/translate';
import { onCrossSigningChange } from '../matrix/crypto/crossSigningStore';
import { claimOffer } from '../matrix/crypto/offers';
import { recoveryStatus } from '../matrix/crypto/recovery';
import { type AppState, printAction } from '../state/appState';
import { resolvePlacement } from '../state/placement';
import { recoveryWindowOpen } from '../state/recoveryWindow';
import { matrixMediaSession, matrixUserId } from '../state/roomWindow';
import { useAppDispatch, useAppState } from '../state/StateContext';
import { STATUS_WINDOW_ID } from '../windows/model';

/** Keeps the accounts whose cross-signing becomes ready and that lack recovery being offered it. */
export function useRecoveryOffer(): void {
  const state = useAppState();
  const dispatch = useAppDispatch();
  const stateRef = useRef<AppState>(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);
  useEffect(
    () =>
      onCrossSigningChange((accountKey, change) => {
        const session = matrixMediaSession(stateRef.current, accountKey);
        if (change !== 'ready' || session === null) {
          return;
        }
        const user = matrixUserId(stateRef.current, accountKey);
        void recoveryStatus(session, user).then((status) => {
          if (status.kind !== 'none' || !claimOffer('recovery', accountKey)) {
            return;
          }
          dispatch({
            type: 'openPlaced',
            action: recoveryWindowOpen(accountKey),
            placement: resolvePlacement(stateRef.current.settings, 'recovery', null),
            quiet: true,
          });
          dispatch(
            printAction(STATUS_WINDOW_ID, 'info', t('features.recovery.offer_line', { user })),
          );
        });
      }),
    [dispatch],
  );
}
