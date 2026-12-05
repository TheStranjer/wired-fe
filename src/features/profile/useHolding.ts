/**
 * Which of the viewer's lists hold one account: read when wanted, and again
 * whenever a membership changes, so the ticks of the profile's list menu stay
 * true.
 */
import { useEffect, useState } from 'react';

import { accountLists } from '../../api/endpoints/lists';
import { describeApiError } from '../../api/errors';
import { useRefreshDeps } from '../../state/RefreshContext';
import { withFreshToken } from '../../state/refreshSession';
import { useAppState } from '../../state/StateContext';

/** The ids of the lists that hold the account (null until read), and why a read failed. */
export type Holding = {
  readonly ids: ReadonlySet<string> | null;
  readonly error: string | null;
};

/** Nothing read yet. */
const UNREAD: Holding = { ids: null, error: null };

/** Whose lists to look through, for which account, and whether anyone is looking. */
export type HoldingQuery = {
  readonly accountKey: string;
  readonly accountId: string;
  readonly wanted: boolean;
};

/** The lists of the viewer that hold the account of {@link query}. */
export function useHolding({ accountKey, accountId, wanted }: HoldingQuery): Holding {
  const { membershipRevision } = useAppState();
  const deps = useRefreshDeps();
  const [holding, setHolding] = useState<Holding>(UNREAD);
  useEffect(() => {
    if (!wanted) {
      return undefined;
    }
    const controller = new AbortController();
    const load = async (): Promise<void> => {
      const read = await withFreshToken(
        deps,
        accountKey,
        async (session) => await accountLists(session, accountId, controller.signal),
      );
      if (!controller.signal.aborted) {
        setHolding(
          read.ok
            ? { ids: new Set(read.value.map((list) => list.id)), error: null }
            : { ids: null, error: describeApiError(read.error) },
        );
      }
    };
    void load();
    return () => {
      controller.abort();
    };
  }, [accountId, accountKey, deps, membershipRevision, wanted]);
  return holding;
}
