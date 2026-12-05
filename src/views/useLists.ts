/**
 * One account's lists for whatever shows them: the lists window, the profile
 * menu, the feed editor, the start menu and completion. They are read only
 * when something wants them, and kept in the app state, where the `/list`
 * commands put their changes, so every view of them follows.
 */
import { useEffect, useState } from 'react';

import { getLists } from '../api/endpoints/lists';
import { describeApiError } from '../api/errors';
import type { List } from '../api/schemas/list';
import { isAnonKey } from '../state/anonAccount';
import { useRefreshDeps } from '../state/RefreshContext';
import { type RefreshDeps, withFreshToken } from '../state/refreshSession';
import { useAppState } from '../state/StateContext';

/** The lists as they stand: null until first read, and why the last read failed. */
export type ListsLoad = {
  readonly lists: readonly List[] | null;
  readonly error: string | null;
};

/** Reads the lists of {@link accountKey} into the state; why it could not, or null. */
async function readLists(
  deps: RefreshDeps,
  accountKey: string,
  signal: AbortSignal,
): Promise<string | null> {
  const read = await withFreshToken(
    deps,
    accountKey,
    async (session) => await getLists(session, signal),
  );
  if (read.ok) {
    deps.dispatch({ type: 'lists', accountKey, lists: read.value });
    return null;
  }
  return read.error.kind === 'aborted' ? null : describeApiError(read.error);
}

/**
 * The lists of {@link accountKey}, read afresh each time {@link wanted} turns
 * on. A signed-out key has none to read.
 */
export function useLists(accountKey: string | null, wanted: boolean): ListsLoad {
  const lists = useAppState().lists.get(accountKey ?? '') ?? null;
  const deps = useRefreshDeps();
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!wanted || accountKey === null || isAnonKey(accountKey)) {
      return undefined;
    }
    const controller = new AbortController();
    void readLists(deps, accountKey, controller.signal).then(setError);
    return () => {
      controller.abort();
    };
  }, [accountKey, deps, wanted]);
  return { lists, error };
}
