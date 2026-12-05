/** The hook that runs a feed window's catch-up (./feedCatchUp) when asked. */

import { runFeedCatchUp } from './feedCatchUp';
import { feedReader } from './feedLoad';
import type { FeedSourceRef } from '../../state/feeds';
import { useRefreshDeps } from '../../state/RefreshContext';
import { useAppDispatch, useAppState } from '../../state/StateContext';
import { useCatchUp } from '../../views/useCatchUp';

/** Catch the feed window's {@link sources} up on request; none while its feed is gone. */
export function useFeedCatchUp(
  windowId: string,
  sources: readonly FeedSourceRef[] | undefined,
): void {
  const dispatch = useAppDispatch();
  const refresh = useRefreshDeps();
  const { accounts } = useAppState();
  useCatchUp(windowId, async (signal) => {
    if (sources !== undefined) {
      const read = feedReader(refresh, windowId);
      await runFeedCatchUp({ windowId, signal, dispatch, refresh, accounts, read }, sources);
    }
  });
}
