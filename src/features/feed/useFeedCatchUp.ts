/**
 * The hooks that run a feed window's catch-up (./feedCatchUp) when asked, each
 * source on its own (decision 21).
 */

import { runFeedCatchUp } from './feedCatchUp';
import { feedReader } from './feedLoad';
import { catchUpsOf, sourceKey } from '../../state/bufferAsks';
import { type FeedSourceRef, feedById } from '../../state/feeds';
import { useRefreshDeps } from '../../state/RefreshContext';
import { bufferFor } from '../../state/selectors';
import { useAppDispatch, useAppState } from '../../state/StateContext';
import { useCatchUpParts } from '../../views/useCatchUp';

/** Catch the feed window's {@link sources} up on request; none while its feed is gone. */
export function useFeedCatchUp(windowId: string, sources: readonly FeedSourceRef[] = []): void {
  const dispatch = useAppDispatch();
  const refresh = useRefreshDeps();
  const state = useAppState();
  const buffer = bufferFor(state, windowId);
  const asked = sources.map((ref) => ({ part: sourceKey(ref), asks: catchUpsOf(buffer, ref) }));
  useCatchUpParts(windowId, asked, async (signal, parts) => {
    const due = sources.filter((ref) => parts.has(sourceKey(ref)));
    const { accounts } = state;
    const read = feedReader(refresh, windowId);
    await runFeedCatchUp({ windowId, signal, dispatch, refresh, accounts, read }, due);
  });
}

/** {@link useFeedCatchUp} for a window no pane draws, its sources read from its ref's feed. */
export function useUndrawnFeedCatchUp(windowId: string): void {
  const { windows, settings } = useAppState();
  const target = windows.windows.find((win) => win.id === windowId)?.ref.target;
  useFeedCatchUp(windowId, feedById(settings.feeds, target ?? '')?.sources);
}
