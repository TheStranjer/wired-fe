/**
 * What the Olm machine says of the account's sessions, for the devices window
 * (WFE-402), and where the account's cross-signing stands: both change while
 * the window is open (a verification finishes, the setup moves on), so each is
 * read again then.
 */

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';

import { crossSigningState, onCrossSigningChange } from '../../matrix/crypto/crossSigning';
import type { CrossSigningState } from '../../matrix/crypto/crossSigningStore';
import { deviceTrust } from '../../matrix/crypto/deviceTrust';

/** Hears every change of any account's cross-signing state. */
function subscribe(notify: () => void): () => void {
  return onCrossSigningChange(() => {
    notify();
  });
}

/** The cross-signing state of {@link accountKey}, kept current. */
export function useCrossSigning(accountKey: string): CrossSigningState {
  const read = useCallback(() => crossSigningState(accountKey), [accountKey]);
  return useSyncExternalStore(subscribe, read);
}

/**
 * Whether the machine trusts each device of {@link userId}, by device id; null
 * while it has not said or cannot. Read again when the account's cross-signing
 * state or {@link refreshOn} (whatever else should make it look again, such as
 * a new list of sessions) changes.
 */
export function useDeviceTrust(
  accountKey: string,
  userId: string,
  refreshOn: unknown,
): ReadonlyMap<string, boolean> | null {
  const [trust, setTrust] = useState<ReadonlyMap<string, boolean> | null>(null);
  const state = useCrossSigning(accountKey);

  useEffect(() => {
    let current = true;
    void deviceTrust(accountKey, userId).then((answer) => {
      if (current) {
        setTrust(answer);
      }
    });
    return () => {
      current = false;
    };
  }, [accountKey, userId, state, refreshOn]);

  return trust;
}
