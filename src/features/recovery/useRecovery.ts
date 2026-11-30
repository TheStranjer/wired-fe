/**
 * What the recovery window of an account shows (WFE-392): whether the account
 * has secret storage, and the walk from "none" through setting it up to the
 * recovery key shown once. A key made and not yet acknowledged is picked up
 * again (src/matrix/crypto/recovery), so closing the window never loses it.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';

import type { MatrixSession } from '../../api/matrix/request';
import {
  type RecoveryStatus,
  acknowledgeRecovery,
  pendingRecoveryKey,
  recoveryStatus,
} from '../../matrix/crypto/recovery';
import { startRecovery } from '../../matrix/crypto/recoveryStart';
import { matrixMediaSession, matrixUserId } from '../../state/roomWindow';
import { useAppState } from '../../state/StateContext';

/** The stages of the window. */
type RecoveryView =
  | { readonly kind: 'checking' | 'none' | 'working' | 'failed' | 'error' }
  | { readonly kind: 'exists'; readonly keyId: string }
  | { readonly kind: 'showing'; readonly recoveryKey: string };

/** What the window can do about {@link RecoveryView}. */
export type Recovery = {
  readonly view: RecoveryView;
  /** Sets recovery up; the view follows. */
  readonly setUp: () => void;
  /** The reader has saved the key: it is forgotten here. */
  readonly acknowledge: () => void;
};

/** The view a {@link status} of the account leads to. */
function viewOf(status: RecoveryStatus): RecoveryView {
  return status.kind === 'exists' ? { kind: 'exists', keyId: status.keyId } : status;
}

/** The first view of {@link accountKey}: its unacknowledged key, or the check. */
function firstView(accountKey: string): RecoveryView {
  const recoveryKey = pendingRecoveryKey(accountKey);
  return recoveryKey === null ? { kind: 'checking' } : { kind: 'showing', recoveryKey };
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

/** The recovery of {@link accountKey}'s Matrix account, as its window follows it. */
export function useRecovery(accountKey: string): Recovery {
  const userId = matrixUserId(useAppState(), accountKey);
  const session = useSession(accountKey);
  const [view, setView] = useState<RecoveryView>(() => firstView(accountKey));
  useEffect(() => {
    if (session === null) {
      return;
    }
    let live = true;
    void recoveryStatus(session, userId).then((status) => {
      if (live) {
        setView((now) => (now.kind === 'checking' ? viewOf(status) : now));
      }
    });
    return () => {
      live = false;
    };
  }, [session, userId]);
  const setUp = useCallback(() => {
    setView({ kind: 'working' });
    void startRecovery(accountKey, session, userId).then((key) => {
      setView(key === null ? { kind: 'failed' } : { kind: 'showing', recoveryKey: key });
    });
  }, [accountKey, session, userId]);
  const acknowledge = useCallback(() => {
    acknowledgeRecovery(accountKey);
  }, [accountKey]);
  return { view: session === null ? { kind: 'error' } : view, setUp, acknowledge };
}
