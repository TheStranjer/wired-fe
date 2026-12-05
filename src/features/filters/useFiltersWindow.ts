/**
 * What one filters window reads and does (WFE-457): the account's filters from
 * the filter cache, read afresh each time the window is shown, and the changes
 * its form and rows ask for. A failure outside the form is printed into the
 * window.
 */

import { useCallback, useEffect, useMemo } from 'react';

import {
  createFilter,
  deleteFilter,
  type FilterInput,
  updateFilter,
} from '../../api/endpoints/filters';
import { describeApiError } from '../../api/errors';
import type { FilterV1 } from '../../api/schemas/filter';
import { printAction } from '../../state/appState';
import {
  type FilterTarget,
  changeFilters,
  reloadFilters,
  staleNotice,
} from '../../state/filterEdit';
import { useRefreshDeps } from '../../state/RefreshContext';
import { type SessionCall, withFreshToken } from '../../state/refreshSession';
import { useAppState } from '../../state/StateContext';

/** The window's title, its account's filters and the two changes. */
type FiltersWindowState = {
  readonly title: string;
  /** Undefined until they are first read. */
  readonly filters: readonly FilterV1[] | undefined;
  /** Adds the filter, or changes {@link filter}; resolves to why not, or null. */
  readonly save: (filter: FilterV1 | null, input: FilterInput) => Promise<string | null>;
  readonly remove: (filter: FilterV1) => void;
};

/** Makes one change; resolves to why it was refused, or null. */
type Change = (call: SessionCall<unknown>) => Promise<string | null>;

/** The filters of {@link accountKey} as the state layer changes them; stable between renders. */
function useTarget(accountKey: string): FilterTarget {
  const refresh = useRefreshDeps();
  return useMemo(
    () => ({
      accountKey,
      dispatch: refresh.dispatch,
      withToken: async (call) => await withFreshToken(refresh, accountKey, call),
    }),
    [accountKey, refresh],
  );
}

/** The change runner of window {@link windowId}, which is told when the list went stale. */
function useChange(windowId: string, target: FilterTarget): Change {
  return useCallback(
    async (call) => {
      const changed = await changeFilters(target, call);
      if (!changed.ok) {
        return describeApiError(changed.error);
      }
      if (changed.value !== null) {
        target.dispatch(printAction(windowId, 'warn', staleNotice(changed.value)));
      }
      return null;
    },
    [windowId, target],
  );
}

/** Read the list into the cache whenever the window is shown. */
function useLoad(windowId: string, target: FilterTarget): void {
  useEffect(() => {
    if (target.accountKey === '') {
      return;
    }
    void reloadFilters(target).then((answer) => {
      if (!answer.ok) {
        target.dispatch(printAction(windowId, 'error', describeApiError(answer.error)));
      }
    });
  }, [windowId, target]);
}

/** The filters window {@link windowId}. */
export function useFiltersWindow(windowId: string): FiltersWindowState {
  const state = useAppState();
  const win = state.windows.windows.find((candidate) => candidate.id === windowId);
  const accountKey = win?.ref.accountKey ?? '';
  const target = useTarget(accountKey);
  const change = useChange(windowId, target);
  useLoad(windowId, target);
  return {
    title: win?.title ?? '',
    filters: state.filters.get(accountKey),
    save: async (filter, input) =>
      await change(async (session) =>
        filter === null
          ? await createFilter(session, input)
          : await updateFilter(session, filter.id, input),
      ),
    remove: (filter) => {
      void change(async (session) => await deleteFilter(session, filter.id)).then((refused) => {
        if (refused !== null) {
          target.dispatch(printAction(windowId, 'error', refused));
        }
      });
    },
  };
}
