/**
 * The posts under a profile's tabs: the current tab's statuses query through
 * the shared paged loader, so paging and catch-up (decision 21) send it too.
 * When the tab changes, the loader in flight is dropped, the scrollback emptied
 * (`relist`) and a fresh loader starts. The Posts tab fills its pinned footer
 * (./PinnedLoader) before its first page.
 */

import { type JSX, useEffect } from 'react';

import { PinnedLoader } from './PinnedLoader';
import { accountStatuses } from '../../api/endpoints/accountRead';
import type { ProfileTab } from '../../lib/profileTab';
import { UNFILTERED_KEY } from '../../state/notificationFilter';
import { bufferFor, loadKeyFor } from '../../state/selectors';
import { useAppDispatch, useAppState } from '../../state/StateContext';
import { useTimeline } from '../../views/useTimeline';

/** What each tab narrows the account's statuses by. */
const TAB_FILTERS: Readonly<Record<ProfileTab, Parameters<typeof accountStatuses>[2]>> = {
  posts: { excludeReplies: true },
  replies: {},
  media: { onlyMedia: true },
};

/** Whose statuses, in which window, on which tab. */
type FeedProps = {
  readonly windowId: string;
  readonly target: string;
  readonly tab: ProfileTab;
};

/** Keeps the window's buffer filled with the tab's statuses. */
function TabLoader({ windowId, target, tab }: FeedProps): null {
  useTimeline(windowId, async (session, page, signal) => {
    return await accountStatuses(session, target, { ...TAB_FILTERS[tab], page }, signal);
  });
  return null;
}

/** The loader the tab's buffer needs next: the pinned footer's, then the pages'. */
export function ProfileFeed(props: FeedProps): JSX.Element | null {
  const { windowId, target, tab } = props;
  const state = useAppState();
  const dispatch = useAppDispatch();
  const buffer = bufferFor(state, windowId);
  const listKey = tab === 'posts' ? UNFILTERED_KEY : tab;
  const held = buffer.listKey ?? UNFILTERED_KEY;
  useEffect(() => {
    if (held !== listKey) {
      dispatch({ type: 'relist', windowId, listKey });
    }
  }, [held, listKey, windowId, dispatch]);
  if (held !== listKey) {
    return null;
  }
  const accountKey = loadKeyFor(state, windowId);
  if (tab === 'posts' && buffer.pinsLoaded !== true && accountKey !== null) {
    return <PinnedLoader accountKey={accountKey} target={target} windowId={windowId} />;
  }
  return <TabLoader key={listKey} {...props} />;
}
