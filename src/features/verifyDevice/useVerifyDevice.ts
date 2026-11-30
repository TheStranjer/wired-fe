/**
 * What the verify-this-device window shows (WFE-396): the choice between the
 * recovery key and another device, the field for the key, the wait while it is
 * used and the end. The key typed goes straight to the unlock
 * (src/matrix/crypto/recoveryStart) and is kept nowhere here; another device
 * starts the self-verification (the `verification` window takes over).
 */

import { useCallback, useEffect, useMemo, useState } from 'react';

import type { MatrixSession } from '../../api/matrix/request';
import type { MessageKey } from '../../i18n/messages';
import { crossSigningState } from '../../matrix/crypto/crossSigningStore';
import { recoveryStatus } from '../../matrix/crypto/recovery';
import { startUnlock } from '../../matrix/crypto/recoveryStart';
import type { UnlockResult } from '../../matrix/crypto/recoveryUnlock';
import { startVerify, verifyRefusal } from '../../matrix/verifyStarter';
import { resolvePlacement } from '../../state/placement';
import { matrixMediaSession, matrixUserId } from '../../state/roomWindow';
import { useAppDispatch, useAppState } from '../../state/StateContext';
import { verificationWindowOpen } from '../../state/verificationWindow';

/** The stages of the window. `note` is a translated line about the last try, if it went wrong. */
type View =
  | { readonly kind: 'checking' | 'working' | 'ready' | 'error' }
  | { readonly kind: 'options'; readonly hasRecovery: boolean; readonly note: string | null }
  | { readonly kind: 'entering'; readonly problem: MessageKey | null };

/** What the window can do about {@link View}. */
export type VerifyDevice = {
  readonly view: View;
  /** Goes to the field for the recovery key. */
  readonly chooseKey: () => void;
  /** Goes back to the choice. */
  readonly back: () => void;
  /** Verifies with the recovery key {@link text}. */
  readonly submit: (text: string) => void;
  /** Starts a verification with the account's other devices. */
  readonly verifyElsewhere: () => void;
};

/** The line each way an unlock can fail says. */
const PROBLEMS: Readonly<Record<'badFormat' | 'wrongKey' | 'failed', MessageKey>> = {
  badFormat: 'features.verify_device.bad_format',
  wrongKey: 'features.verify_device.wrong_key',
  failed: 'features.verify_device.failed',
};

/** The view an unlock that ended as {@link result} leads to. */
function viewOf(result: UnlockResult): View {
  switch (result) {
    case 'unlocked':
      return { kind: 'ready' };
    case 'noStorage':
      return { kind: 'options', hasRecovery: false, note: null };
    case 'badFormat':
    case 'wrongKey':
    case 'failed':
      return { kind: 'entering', problem: PROBLEMS[result] };
  }
}

/** The homeserver connection of {@link accountKey}, steady across renders while it does not change. */
function useSession(accountKey: string): MatrixSession | null {
  const found = matrixMediaSession(useAppState(), accountKey);
  const baseUrl = found?.baseUrl;
  const token = found?.token;
  return useMemo(
    () => (baseUrl === undefined || token === undefined ? null : { baseUrl, token }),
    [baseUrl, token],
  );
}

/** The first view: the end when this device is verified already, else the check. */
function firstView(accountKey: string): View {
  return crossSigningState(accountKey) === 'ready' ? { kind: 'ready' } : { kind: 'checking' };
}

/** Asks whether the account has secret storage and turns the check into the choice. */
function useCheck(
  target: { readonly session: MatrixSession | null; readonly userId: string },
  setView: (change: (now: View) => View) => void,
): void {
  const { session, userId } = target;
  useEffect(() => {
    if (session === null) {
      return;
    }
    let live = true;
    void recoveryStatus(session, userId).then((status) => {
      if (live) {
        setView((now) =>
          now.kind === 'checking'
            ? { kind: 'options', hasRecovery: status.kind !== 'none', note: null }
            : now,
        );
      }
    });
    return () => {
      live = false;
    };
  }, [session, userId, setView]);
}

/** Starts a verification with the other devices of {@link target}'s account; the verification window takes this one's place, or {@link note} says why it could not start. */
function useElsewhere(
  target: { readonly accountKey: string; readonly windowId: string },
  note: (line: string) => void,
): () => void {
  const { accountKey, windowId } = target;
  const { settings } = useAppState();
  const dispatch = useAppDispatch();
  return useCallback(() => {
    const refusal = verifyRefusal(accountKey);
    if (refusal !== null) {
      note(refusal);
      return;
    }
    void startVerify(accountKey, { kind: 'own', deviceId: null }).then((started) => {
      if (!started.ok) {
        note(started.message);
        return;
      }
      const action = verificationWindowOpen(accountKey, started.sessionId, started.user);
      const placement = resolvePlacement(settings, 'verification', null);
      dispatch({ type: 'openPlaced', action, placement });
      dispatch({ type: 'windows', action: { type: 'close', id: windowId } });
    });
  }, [accountKey, dispatch, note, settings, windowId]);
}

/** The verify-this-device window of {@link accountKey}, which lives in {@link windowId}. */
export function useVerifyDevice(accountKey: string, windowId: string): VerifyDevice {
  const state = useAppState();
  const userId = matrixUserId(state, accountKey);
  const session = useSession(accountKey);
  const [view, setView] = useState<View>(() => firstView(accountKey));
  useCheck({ session, userId }, setView);
  const note = useCallback((line: string) => {
    setView((now) => (now.kind === 'options' ? { ...now, note: line } : now));
  }, []);
  const submit = useCallback(
    (text: string) => {
      setView({ kind: 'working' });
      void startUnlock(accountKey, session, { userId, text }).then((result) => {
        setView(viewOf(result));
      });
    },
    [accountKey, session, userId],
  );
  const verifyElsewhere = useElsewhere({ accountKey, windowId }, note);
  const chooseKey = useCallback(() => {
    setView({ kind: 'entering', problem: null });
  }, []);
  const back = useCallback(() => {
    setView({ kind: 'options', hasRecovery: true, note: null });
  }, []);
  return {
    view: session === null ? { kind: 'error' } : view,
    chooseKey,
    back,
    submit,
    verifyElsewhere,
  };
}
