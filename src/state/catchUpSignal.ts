/**
 * What makes windows catch up by themselves, and which of them (decision 21):
 * the signals, and the pure rule that says whether one concerns a window.
 * ./catchUpActions turns a signal into the per-window asks.
 */

import { isAnonKey } from './anonAccount';
import { type FeedSourceRef, type Feeds, feedById } from './feeds';
import type { WindowKind, WindowState } from '../windows/model';

/** Something happened that may have left windows behind. `account` is an account key. */
export type CatchUpSignal =
  | { readonly kind: 'resumed'; readonly awayMs: number }
  | { readonly kind: 'online' }
  | { readonly kind: 'streamReconnected'; readonly account: string }
  | { readonly kind: 'postPublished'; readonly account: string };

/** The one action every source of a signal dispatches. */
export type CatchUpSignalAction = {
  readonly type: 'catchUpSignal';
  readonly signal: CatchUpSignal;
};

/** Report {@link signal} to the reducer. */
export function signalAction(signal: CatchUpSignal): CatchUpSignalAction {
  return { type: 'catchUpSignal', signal };
}

/** A post of {@link accountKey} went out; no account is the empty key, which no window has. */
export function publishedAction(accountKey: string | null): CatchUpSignalAction {
  return signalAction({ kind: 'postPublished', account: accountKey ?? '' });
}

/** The kinds whose buffer a loader can catch up, every kind named so a new one has to say. */
const CATCHES_UP: Record<WindowKind, boolean> = {
  status: false,
  home: true,
  local: true,
  federated: true,
  connected: true,
  trending: true,
  notifications: true,
  bookmarks: true,
  thread: true,
  hashtag: true,
  profile: true,
  dm: true,
  search: false,
  composer: false,
  feed: true,
  feedEditor: false,
  people: false,
  media: false,
  follows: false,
  editProfile: false,
  requests: false,
  scheduled: false,
  listens: true,
  drafts: false,
  scrobble: false,
  filters: false,
  engagement: false,
  list: true,
  lists: false,
  admin: false,
};

/** The sources of a feed that {@link signal} asks to catch up. */
export function concernedSources(
  signal: CatchUpSignal,
  sources: readonly FeedSourceRef[],
): readonly FeedSourceRef[] {
  switch (signal.kind) {
    case 'resumed':
    case 'online':
      return sources;
    case 'streamReconnected':
      return sources.filter((ref) => ref.accountKey === signal.account);
    case 'postPublished':
      return sources.filter((ref) => ref.accountKey === signal.account && ref.source === 'home');
  }
}

/** The sources of the feed the window {@link win} shows; none when the feed is gone. */
export function feedSourcesOf(feeds: Feeds, win: WindowState): readonly FeedSourceRef[] {
  return feedById(feeds, win.ref.target ?? '')?.sources ?? [];
}

/** Whether {@link signal} asks the window {@link win} to catch up. */
export function concerns(signal: CatchUpSignal, win: WindowState, feeds: Feeds): boolean {
  const { kind, accountKey } = win.ref;
  if (!CATCHES_UP[kind]) {
    return false;
  }
  if (signal.kind === 'resumed' || signal.kind === 'online') {
    return true;
  }
  if (kind === 'feed') {
    return concernedSources(signal, feedSourcesOf(feeds, win)).length > 0;
  }
  const own = accountKey === signal.account && !isAnonKey(accountKey);
  return own && (signal.kind === 'streamReconnected' || kind === 'home');
}
