/**
 * The first step of a Posts tab: `?pinned=true`, asked once, before the first
 * page. The answer becomes the buffer's pinned footer, which is never paged. A
 * failure prints its description and leaves the footer empty, so the posts
 * still load. Unmounting aborts the request, which then reports nothing.
 */

import { useEffect } from 'react';

import { accountStatuses } from '../../api/endpoints/accountRead';
import { describeApiError } from '../../api/errors';
import { printAction } from '../../state/appState';
import { statusesAction } from '../../state/pageActions';
import { useRefreshDeps } from '../../state/RefreshContext';
import { type RefreshDeps, withFreshToken } from '../../state/refreshSession';
import { type Dispatch, useAppDispatch } from '../../state/StateContext';

/** Which footer to fill, and as whom. */
type PinnedProps = {
  readonly windowId: string;
  readonly accountKey: string;
  /** The id of the account whose pins these are. */
  readonly target: string;
};

/** What one fetch needs besides {@link PinnedProps}. */
type PinnedJob = PinnedProps & {
  readonly dispatch: Dispatch;
  readonly refresh: RefreshDeps;
  readonly signal: AbortSignal;
};

/** Fetch the pinned posts and report them. */
async function fetchPinned(job: PinnedJob): Promise<void> {
  const { windowId, target, dispatch, signal } = job;
  const found = await withFreshToken(
    job.refresh,
    job.accountKey,
    async (session) => await accountStatuses(session, target, { pinned: true }, signal),
  );
  if (signal.aborted) {
    return;
  }
  if (!found.ok) {
    dispatch(printAction(windowId, 'error', describeApiError(found.error)));
  }
  dispatch(statusesAction(windowId, found.ok ? found.value.items : [], 'pinned'));
}

/** Fills the pinned footer of one window; draws nothing. */
export function PinnedLoader({ windowId, accountKey, target }: PinnedProps): null {
  const dispatch = useAppDispatch();
  const refresh = useRefreshDeps();
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    void fetchPinned({ windowId, accountKey, target, dispatch, refresh, signal });
    return () => {
      controller.abort();
    };
  }, [windowId, accountKey, target, dispatch, refresh]);
  return null;
}
