/**
 * The shell's side of the Matrix sync (WFE-362): keeps one sync loop
 * (`src/matrix/syncEngine`) running for each account that has a Matrix
 * identity, starts it when the account signs in or its instance turns out to
 * have Matrix, and stops it when the account signs out, expires or the shell
 * unmounts. Each response first goes to the account's Olm machine (WFE-383).
 * A token refresh does not restart a loop. Each request carries the
 * reader's presence (WFE-378): `online` while the page is visible and in use,
 * `unavailable` after `/away` or five idle minutes, `offline` when
 * `matrixShareActivity` is off. A loop reads the rooms the app state holds for
 * its account when it looks for mentions (WFE-381), through a ref that every
 * render brings up to date.
 */
import { useEffect, useRef } from 'react';

import { type RunningSync, reconcileSyncs, stopAllSyncs, wantedSyncs } from './matrixSyncs';
import { type ActivityWatch, watchActivity } from '../matrix/activity';
import { decryptResponse } from '../matrix/crypto/decryptSync';
import { syncCryptoStep } from '../matrix/crypto/syncTrigger';
import { isAway, outgoingPresence } from '../matrix/outgoingPresence';
import { startSync } from '../matrix/syncEngine';
import { useRefreshDeps } from '../state/RefreshContext';
import { useAppDispatch, useAppState } from '../state/StateContext';

/**
 * Runs the sync loops the account list, the detected capabilities and the
 * expired set call for. Reconciling is a comparison of a few small maps, so it
 * runs after every render instead of tracking what the answer depends on.
 */
export function useMatrixSyncs(): void {
  const state = useAppState();
  const dispatch = useAppDispatch();
  const deps = useRefreshDeps();
  const runningRef = useRef(new Map<string, RunningSync>());
  const watchRef = useRef<ActivityWatch | null>(null);
  const shareRef = useRef(state.settings.matrixShareActivity);
  const stateRef = useRef(state);
  useEffect(() => {
    const watch = watchActivity(document);
    watchRef.current = watch;
    return () => {
      watch.stop();
      watchRef.current = null;
    };
  }, []);
  useEffect(() => {
    shareRef.current = state.settings.matrixShareActivity;
    stateRef.current = state;
    reconcileSyncs(runningRef.current, wantedSyncs(deps, state), (session) =>
      startSync(session, dispatch, {
        receive: syncCryptoStep(deps),
        decrypt: async (accountKey, response) =>
          await decryptResponse(accountKey, response, dispatch),
        presence: () =>
          outgoingPresence(shareRef.current, isAway(session.accountKey), watchRef.current),
        rooms: () => stateRef.current.matrix.get(session.accountKey)?.rooms ?? new Map(),
      }),
    );
  });
  useEffect(
    () => () => {
      stopAllSyncs(runningRef.current);
    },
    [],
  );
}
