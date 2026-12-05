/**
 * The members of one list, read whole from the instance and read again
 * whenever a membership changes anywhere in the app.
 */
import { useEffect, useState } from 'react';

import { listMembers } from '../../api/endpoints/lists';
import { describeApiError } from '../../api/errors';
import type { Account } from '../../api/schemas/account';
import { useRefreshDeps } from '../../state/RefreshContext';
import { withFreshToken } from '../../state/refreshSession';
import { useAppState } from '../../state/StateContext';

/** The members as last read (null until then), and why the last read failed. */
export type Members = {
  readonly members: readonly Account[] | null;
  readonly error: string | null;
};

/** Nothing read yet. */
const UNREAD: Members = { members: null, error: null };

/** The members of the list {@link listId} of {@link accountKey}. */
export function useMembers(accountKey: string, listId: string): Members {
  const { membershipRevision } = useAppState();
  const deps = useRefreshDeps();
  const [read, setRead] = useState<Members>(UNREAD);
  useEffect(() => {
    const controller = new AbortController();
    const load = async (): Promise<void> => {
      const answer = await withFreshToken(
        deps,
        accountKey,
        async (session) => await listMembers(session, listId, controller.signal),
      );
      if (!controller.signal.aborted) {
        setRead(
          answer.ok
            ? { members: answer.value, error: null }
            : { members: null, error: describeApiError(answer.error) },
        );
      }
    };
    void load();
    return () => {
      controller.abort();
    };
  }, [accountKey, deps, listId, membershipRevision]);
  return read;
}
