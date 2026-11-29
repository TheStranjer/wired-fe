/**
 * Keeps each account's Olm machine told whom to track (WFE-390): after the app
 * state took a sync in, the members of the encrypted rooms of every account go
 * to `src/matrix/crypto/tracking`, which hands the machine only users it does
 * not know yet. A room that turned encrypted, or a member who joined, is in the
 * new state, so the next pass picks it up.
 */
import { useEffect } from 'react';

import { trackMembers } from '../matrix/crypto/tracking';
import { useRefreshDeps } from '../state/RefreshContext';
import { useAppState } from '../state/StateContext';

/** Tracks the members of the encrypted rooms whenever the Matrix part of the state changes. */
export function useTrackedMembers(): void {
  const { matrix } = useAppState();
  const deps = useRefreshDeps();
  useEffect(() => {
    for (const [accountKey, account] of matrix) {
      void trackMembers(deps, accountKey, account.rooms);
    }
  }, [matrix, deps]);
}
