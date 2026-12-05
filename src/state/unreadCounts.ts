/**
 * Each signed-in account's unread notification count (decision 22) as pure
 * state: the count and where it came from, what a streamed arrival and a
 * moved reading place do to it, and which accounts' streams are open.
 */
import type { StoredAccount } from '../accounts/accountStore';
import { compareIds } from '../lib/compareIds';

/** How many notifications the fallback asks for. */
export const UNREAD_PAGE_LIMIT = 40;

/** The server's own count, Pleroma's marker count, or a count of the first page. */
type UnreadSource = 'server' | 'marker' | 'page';

/** One account's unread notifications. */
export type UnreadCount = {
  readonly source: UnreadSource;
  readonly count: number;
  /** There may be more: every notification of a full page was unread. */
  readonly capped: boolean;
  /** The ids counted one by one: the page's unread ones and the streamed arrivals. */
  readonly ids: readonly string[];
};

/** The part of the app state that holds the counts. */
export type UnreadState = {
  readonly unread: ReadonlyMap<string, UnreadCount>;
  /** The accounts whose stream is open. */
  readonly streaming: ReadonlySet<string>;
};

/** Nothing counted, no stream open. */
export function noUnread(): UnreadState {
  return { unread: new Map(), streaming: new Set() };
}

/** What can happen to the counts. */
export type UnreadAction =
  | { readonly type: 'unreadCounted'; readonly accountKey: string; readonly unread: UnreadCount }
  | { readonly type: 'unreadArrived'; readonly accountKey: string; readonly id: string }
  | { readonly type: 'unreadRead'; readonly accountKey: string; readonly place: string }
  | { readonly type: 'streamStatus'; readonly accountKey: string; readonly open: boolean };

/** The action types of {@link UnreadAction}, every one of them by name. */
const TYPES: Record<UnreadAction['type'], true> = {
  unreadCounted: true,
  unreadArrived: true,
  unreadRead: true,
  streamStatus: true,
};

/** Whether this action belongs to the unread counts. */
export function isUnreadAction(action: { readonly type: string }): action is UnreadAction {
  return Object.hasOwn(TYPES, action.type);
}

/** A count the server itself made. */
export function serverCounted(source: 'server' | 'marker', count: number): UnreadCount {
  return { source, count, capped: false, ids: [] };
}

/** The `ids` newer than `place`; all of them without one. */
function newerThan(ids: readonly string[], place: string | undefined): readonly string[] {
  return place === undefined ? ids : ids.filter((id) => compareIds(id, place) > 0);
}

/** The count of a first page's `ids` that are newer than `place`; all of them without one. */
export function pageCounted(ids: readonly string[], place: string | undefined): UnreadCount {
  const unread = newerThan(ids, place);
  const capped = unread.length >= UNREAD_PAGE_LIMIT;
  return { source: 'page', count: unread.length, capped, ids: unread };
}

/** `unread` with notification `id` arrived: one more, unless it is counted already. */
function arrived(unread: UnreadCount, id: string): UnreadCount {
  return unread.ids.includes(id)
    ? unread
    : { ...unread, count: unread.count + 1, ids: [...unread.ids, id] };
}

/** `unread` with the place moved to `place`; only a page's count can tell what that read. */
function readUpTo(unread: UnreadCount, place: string): UnreadCount {
  if (unread.source !== 'page') {
    return unread;
  }
  const ids = newerThan(unread.ids, place);
  return ids.length === unread.ids.length
    ? unread
    : { ...unread, count: ids.length, capped: false, ids };
}

/** `state` with the account's count changed by `change`; the same state when nothing moves. */
function changed<S extends UnreadState>(
  state: S,
  accountKey: string,
  change: (unread: UnreadCount) => UnreadCount,
): S {
  const before = state.unread.get(accountKey);
  const after = before === undefined ? undefined : change(before);
  return after === undefined || after === before
    ? state
    : { ...state, unread: new Map(state.unread).set(accountKey, after) };
}

/** `state` with the account's stream open or not. */
function streamed<S extends UnreadState>(state: S, accountKey: string, open: boolean): S {
  if (state.streaming.has(accountKey) === open) {
    return state;
  }
  const streaming = new Set(state.streaming);
  if (open) {
    streaming.add(accountKey);
  } else {
    streaming.delete(accountKey);
  }
  return { ...state, streaming };
}

/** Move the counts along by one action. */
export function unreadReducer<S extends UnreadState>(state: S, action: UnreadAction): S {
  const { accountKey } = action;
  switch (action.type) {
    case 'unreadCounted':
      return { ...state, unread: new Map(state.unread).set(accountKey, action.unread) };
    case 'unreadArrived':
      return changed(state, accountKey, (unread) => arrived(unread, action.id));
    case 'unreadRead':
      return changed(state, accountKey, (unread) => readUpTo(unread, action.place));
    case 'streamStatus':
      return streamed(state, accountKey, action.open);
  }
}

/** `state` without the counts and streams of accounts no longer signed in. */
export function keptUnread<S extends UnreadState & { readonly accounts: readonly StoredAccount[] }>(
  state: S,
): S {
  const keys = new Set(state.accounts.map((account) => account.key));
  const unread = [...state.unread].filter(([key]) => keys.has(key));
  const streaming = [...state.streaming].filter((key) => keys.has(key));
  if (unread.length === state.unread.size && streaming.length === state.streaming.size) {
    return state;
  }
  return { ...state, unread: new Map(unread), streaming: new Set(streaming) };
}
