/**
 * The filter verdict on one line of one window (decision 15): which context the
 * window is for that line, and whose v1 filters apply — those of the account
 * that fetched it.
 */

import type { AppState } from './appState';
import type { LineData } from './buffer';
import { postKey } from './bufferPosts';
import { type FeedSource, isListSource } from './feeds';
import { type Verdict, verdictOf } from './filterMatch';
import { shownKey } from './filterState';
import { bufferFor, windowAccountKey } from './selectors';
import type { FilterContext } from '../api/schemas/filter';
import type { Status } from '../api/schemas/status';
import type { WindowKind } from '../windows/model';

/** The context of each kind of window; a kind left out has none. */
const KIND_CONTEXTS: Partial<Record<WindowKind, FilterContext>> = {
  home: 'home',
  list: 'home',
  dm: 'home',
  notifications: 'notifications',
  local: 'public',
  federated: 'public',
  connected: 'home', // wired-be filters this feed with the home context
  trending: 'public', // and trends with the public one
  hashtag: 'public',
  thread: 'thread',
  profile: 'account',
};

/** The context of a feed source; DMs and lists count as home, as on Mastodon. */
function sourceContext(source: FeedSource): FilterContext {
  if (source === 'home' || source === 'dms' || isListSource(source)) {
    return 'home';
  }
  return source === 'mentions' || source === 'notifications' ? 'notifications' : 'public';
}

/** The context of a post in a feed window: that of the source it came from. */
function feedContext(state: AppState, windowId: string, lineKey: string): FilterContext | null {
  const item = bufferFor(state, windowId).feed?.items.find(
    (one) => one.kind === 'post' && postKey(one.status.id) === lineKey,
  );
  return item === undefined ? null : sourceContext(item.source.source);
}

/** The context line {@link line} of window {@link windowId} is seen in. */
function contextOf(state: AppState, windowId: string, line: LineData): FilterContext | null {
  if (line.kind === 'notification') {
    return 'notifications';
  }
  const kind = state.windows.windows.find((win) => win.id === windowId)?.ref.kind;
  if (kind === 'feed') {
    return feedContext(state, windowId, line.key);
  }
  return kind === undefined ? null : (KIND_CONTEXTS[kind] ?? null);
}

/** The verdict on {@link status} as line {@link lineKey} of a window shows it. */
export function lineVerdict(
  state: AppState,
  windowId: string,
  shown: { readonly lineKey: string; readonly status: Status; readonly now?: number },
): Verdict | null {
  const line = bufferFor(state, windowId).lines.find((one) => one.key === shown.lineKey);
  const fetched = line !== undefined && 'accountKey' in line ? line.accountKey : null;
  const filters = state.filters.get(fetched ?? windowAccountKey(state, windowId) ?? '') ?? [];
  const context = line === undefined ? null : contextOf(state, windowId, line);
  return verdictOf(shown.status, filters, { context, now: shown.now ?? Date.now() });
}

/** Whether a verdict collapses {@link status}: some filter warns and the reader has not opened it. */
export function isCollapsed(state: AppState, verdict: Verdict | null, status: Status): boolean {
  return (
    verdict !== null && verdict.titles.length > 0 && !state.shownFiltered.has(shownKey(status))
  );
}
