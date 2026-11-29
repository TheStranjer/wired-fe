/**
 * Opens the verification window of an incoming request by itself (WFE-399):
 * for every Matrix account with an Olm machine, a request another device or
 * user sends (src/matrix/crypto/verification `onIncoming`) opens its
 * `verification` window, where the reader's placement settings say (a float
 * unless they changed it), and prints one line in the status window. A request
 * the window is already open for opens nothing new.
 */

import { useEffect, useRef } from 'react';

import { t } from '../i18n/translate';
import { machineIdentities } from '../matrix/crypto/machineIdentities';
import { type VerificationSession, onIncoming } from '../matrix/crypto/verification';
import { type AppState, printAction } from '../state/appState';
import { resolvePlacement } from '../state/placement';
import { useAppDispatch, useAppState } from '../state/StateContext';
import { verificationWindowOpen } from '../state/verificationWindow';
import { STATUS_WINDOW_ID } from '../windows/model';

/** The account keys of {@link state} that run encryption, as one string so only a change of who has one matters. */
function accountKeys(state: AppState): string {
  return machineIdentities(state)
    .map((identity) => identity.accountKey)
    .join('\n');
}

/** Keeps the incoming verification requests of the signed-in Matrix accounts opening their windows. */
export function useVerificationWindows(): void {
  const state = useAppState();
  const dispatch = useAppDispatch();
  const stateRef = useRef<AppState>(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);
  const keys = accountKeys(state);
  useEffect(() => {
    const open = (accountKey: string, session: VerificationSession): void => {
      const { settings } = stateRef.current;
      dispatch({
        type: 'openPlaced',
        action: verificationWindowOpen(accountKey, session.id, session.otherUser),
        placement: resolvePlacement(settings, 'verification', null),
      });
      const line = t('features.verification.incoming_line', { user: session.otherUser });
      dispatch(printAction(STATUS_WINDOW_ID, 'info', line));
    };
    const stops = keys
      .split('\n')
      .filter((key) => key !== '')
      .map((key) =>
        onIncoming(key, (session) => {
          open(key, session);
        }),
      );
    return () => {
      for (const stop of stops) {
        stop();
      }
    };
  }, [keys, dispatch]);
}
