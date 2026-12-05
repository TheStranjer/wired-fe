/**
 * The loader of one scheduled window (decision 24): the account's whole list,
 * read each time the window is shown, so what has gone out since is gone from
 * it. A failure is printed into the window.
 */

import { useEffect } from 'react';

import { listScheduled } from '../../api/endpoints/scheduledStatuses';
import { describeApiError } from '../../api/errors';
import { printAction } from '../../state/appState';
import { useRefreshDeps } from '../../state/RefreshContext';
import { withFreshToken } from '../../state/refreshSession';
import { useAppDispatch } from '../../state/StateContext';

/** Fill the scheduled window {@link windowId} with the posts of {@link accountKey}. */
export function useScheduled(windowId: string, accountKey: string | null): void {
  const dispatch = useAppDispatch();
  const refresh = useRefreshDeps();
  useEffect(() => {
    if (accountKey === null) {
      return;
    }
    const controller = new AbortController();
    void withFreshToken(
      refresh,
      accountKey,
      async (session) => await listScheduled(session, controller.signal),
    ).then((answer) => {
      if (controller.signal.aborted) {
        return;
      }
      if (answer.ok) {
        const change = { kind: 'load', items: answer.value } as const;
        dispatch({ type: 'scheduled', accountKey, change });
      } else {
        dispatch(printAction(windowId, 'error', describeApiError(answer.error)));
      }
    });
    return () => {
      controller.abort();
    };
  }, [windowId, accountKey, dispatch, refresh]);
}
