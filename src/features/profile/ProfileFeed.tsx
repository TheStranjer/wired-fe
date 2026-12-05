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
import { TimelineCatchUp } from '../../views/TimelineWindow';
import { type FetchPage, useTimeline } from '../../views/useTimeline';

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

/** The pages of tab {@link tab} of the account {@link target} names. */
function pagesOf(target: string, tab: ProfileTab): FetchPage {
  return async (session, page, signal) => {
    return await accountStatuses(session, target, { ...TAB_FILTERS[tab], page }, signal);
  };
}

/** The key of the list a buffer holding {@link tab} is marked with. */
function listKeyOf(tab: ProfileTab): string {
  return tab === 'posts' ? UNFILTERED_KEY : tab;
}

/** Keeps the window's buffer filled with the tab's statuses. */
function TabLoader({ windowId, target, tab }: FeedProps): null {
  useTimeline(windowId, pagesOf(target, tab));
  return null;
}

/**
 * The catch-up of a profile window no pane draws; none while its buffer holds
 * another tab's list, which the window empties when next drawn.
 */
export function ProfileCatchUp({ windowId }: { readonly windowId: string }): JSX.Element | null {
  const state = useAppState();
  const win = state.windows.windows.find((candidate) => candidate.id === windowId);
  const tab = win?.tab ?? 'posts';
  const held = bufferFor(state, windowId).listKey ?? UNFILTERED_KEY;
  return held === listKeyOf(tab) ? (
    <TimelineCatchUp fetchPage={pagesOf(win?.ref.target ?? '', tab)} windowId={windowId} />
  ) : null;
}

/** The loader the tab's buffer needs next: the pinned footer's, then the pages'. */
export function ProfileFeed(props: FeedProps): JSX.Element | null {
  const { windowId, target, tab } = props;
  const state = useAppState();
  const dispatch = useAppDispatch();
  const buffer = bufferFor(state, windowId);
  const listKey = listKeyOf(tab);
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
