/**
 * The shell's side of the Matrix sync (WFE-362): keeps one sync loop
 * (`src/matrix/syncEngine`) running for each account that has a Matrix
 * identity, starts it when the account signs in or its instance turns out to
 * have Matrix, and stops it when the account signs out, expires or the shell
 * unmounts. A token refresh does not restart a loop. A loop reads the rooms the
 * app state holds for its account when it looks for mentions (WFE-381), through
 * a ref that every render brings up to date.
 */
import { useEffect, useRef } from 'react';

import { type RunningSync, reconcileSyncs, stopAllSyncs, wantedSyncs } from './matrixSyncs';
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
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
    reconcileSyncs(runningRef.current, wantedSyncs(deps, state), (session) =>
      startSync(session, dispatch, {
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
