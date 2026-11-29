/**
 * The verification session a window shows (WFE-399): read from the module's
 * store (src/matrix/crypto/verification) and re-read whenever any session
 * changes, so the window follows the machine phase by phase.
 */

import { useCallback, useSyncExternalStore } from 'react';

import {
  type VerificationSession,
  onSessionChange,
  sessionOf,
} from '../../matrix/crypto/verification';

/** The session named {@link id}; undefined when there is none, or {@link id} is null. */
export function useVerificationSession(id: string | null): VerificationSession | undefined {
  const read = useCallback(() => (id === null ? undefined : sessionOf(id)), [id]);
  return useSyncExternalStore(onSessionChange, read);
}
