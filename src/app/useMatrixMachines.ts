/**
 * Starts an Olm machine for every signed-in Matrix account (WFE-364, decision
 * 20), once the session is {@link ready}, and stops the machine of an account
 * that signs out or loses Matrix. Each machine reports itself once in the
 * status window: when it opens, or when another tab holds its store. A machine
 * that opens has its queued requests sent at once (WFE-369). The hook also
 * starts the verification module (WFE-393) and says each cross-signing state
 * change in the status window (WFE-384) and runs the key backup uploads
 * (WFE-397) and the restores of backed-up room keys (WFE-398). Leaving the page closes them all. The
 * machines themselves are owned by ../matrix/crypto/machineOwner.
 */

import { useEffect, useRef } from 'react';

import { startBackup } from '../matrix/crypto/backupTrigger';
import { startCrossSigningLines } from '../matrix/crypto/crossSigningTrigger';
import { machineIdentities } from '../matrix/crypto/machineIdentities';
import { machineLine } from '../matrix/crypto/machineLine';
import { startMachine, startedKeys, stopMachine } from '../matrix/crypto/machineOwner';
import { triggerOutgoing } from '../matrix/crypto/outgoingTrigger';
import { startRestore } from '../matrix/crypto/restoreTrigger';
import { startVerification } from '../matrix/crypto/verification';
import { verificationHost } from '../matrix/crypto/verificationHost';
import { type AppState, printAction } from '../state/appState';
import { useRefreshDeps } from '../state/RefreshContext';
import { useAppDispatch, useAppState } from '../state/StateContext';
import { STATUS_WINDOW_ID } from '../windows/model';

/** Keeps one open machine per Matrix account of the app state, while {@link ready}. */
export function useMatrixMachines(ready: boolean): void {
  const state = useAppState();
  const dispatch = useAppDispatch();
  const deps = useRefreshDeps();
  const stateRef = useRef<AppState>(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);
  // Only a change of who has a machine matters, not every change of the state.
  const wanted = JSON.stringify(machineIdentities(state));

  useEffect(() => {
    if (!ready) {
      return;
    }
    const identities = machineIdentities(stateRef.current);
    const keys = new Set(identities.map((identity) => identity.accountKey));
    for (const key of startedKeys().filter((started) => !keys.has(started))) {
      void stopMachine(key);
    }
    for (const { handle, ...identity } of identities) {
      startMachine(identity, (machine) => {
        const line = machineLine(machine, handle);
        dispatch(printAction(STATUS_WINDOW_ID, line.level, line.text));
        if (machine === 'open') {
          void triggerOutgoing(deps, identity.accountKey);
        }
      });
    }
  }, [ready, wanted, dispatch, deps]);
  useEffect(() => startVerification(verificationHost(deps)), [deps]);
  useEffect(() => startCrossSigningLines(deps), [deps]);
  useEffect(() => startBackup(deps), [deps]);
  useEffect(() => startRestore(deps), [deps]);
  useEffect(
    () => () => {
      for (const key of startedKeys()) {
        void stopMachine(key);
      }
    },
    [],
  );
}
