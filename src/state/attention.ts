/**
 * Which window is attended, and what that means for new posts (decision 21). A
 * window is attended when its pane or float has focus and the browser tab is
 * visible and focused. Arrivals are noted against that, an attended window
 * never keeps a divider, and the reader's scrolling and jumps move the rest.
 */

import { putBuffer } from './appReducer';
import type { AppState } from './appState';
import type { Buffer, LineData } from './buffer';
import { withArrivals, withAway, withDividerRead, withJump } from './bufferFresh';
import { addedLines } from './bufferUnread';
import { accountByKey } from './selectors';
import type { StoredAccount } from '../accounts/accountStore';
import { fullHandle } from '../accounts/handle';
import { focusedWindowId } from '../windows/desktops';

/** What the tab and the reader do that bears on new posts. */
export type FreshAction =
  | { readonly type: 'tabAttention'; readonly attended: boolean }
  | { readonly type: 'readerAway'; readonly windowId: string; readonly away: boolean }
  | { readonly type: 'jumpNew'; readonly windowId: string };

/** The action types of {@link FreshAction}, every one of them by name. */
const FRESH_ACTION_TYPES: Record<FreshAction['type'], true> = {
  tabAttention: true,
  readerAway: true,
  jumpNew: true,
};

/** Whether this action is one of {@link FreshAction}. */
export function isFreshAction(action: { readonly type: string }): action is FreshAction {
  return Object.hasOwn(FRESH_ACTION_TYPES, action.type);
}

/** Whether window {@link windowId} has the focus of a tab somebody is looking at. */
function isAttended(state: AppState, windowId: string): boolean {
  return state.tabAttended && focusedWindowId(state.layout) === windowId;
}

/** The accounts whose posts are the reader's own there: the window's, or all of them for a feed. */
function ownAccounts(state: AppState, windowId: string): readonly StoredAccount[] {
  const key = state.windows.windows.find((win) => win.id === windowId)?.ref.accountKey ?? null;
  if (key === null) {
    return state.accounts;
  }
  const account = accountByKey(state, key);
  return account === null ? [] : [account];
}

/** Whether the line is a post one of {@link own} wrote, as the instance that served it names them. */
function isOwn(state: AppState, own: readonly StoredAccount[], line: LineData): boolean {
  if (line.kind !== 'post') {
    return false;
  }
  const served = accountByKey(state, line.accountKey)?.origin;
  return own.some(
    (account) =>
      fullHandle(line.status.account, served ?? account.origin).toLowerCase() ===
      account.handle.toLowerCase(),
  );
}

/** One window's buffer before and after items arrived in it. */
type Arrival = { readonly before: Buffer; readonly after: Buffer };

/**
 * The buffer after a stream or a catch-up, with what is new noted. A window
 * whose first page is still to come has shown nothing, so nothing is new there;
 * client messages and the reader's own posts never are.
 */
export function noteArrivals(state: AppState, windowId: string, arrival: Arrival): Buffer {
  const { before, after } = arrival;
  if (before.load === 'idle' || before.load === 'loading') {
    return after;
  }
  const own = ownAccounts(state, windowId);
  const keys = addedLines(before, after)
    .filter((line) => line.kind !== 'system' && !isOwn(state, own, line))
    .map((line) => line.key);
  return withArrivals(after, keys, isAttended(state, windowId));
}

/** One window's buffer moved by {@link move}; the same state when nothing changes. */
function inBuffer(state: AppState, windowId: string, move: (buffer: Buffer) => Buffer): AppState {
  const buffer = state.buffers.get(windowId);
  if (buffer === undefined) {
    return state;
  }
  const buffers = putBuffer(state.buffers, windowId, move(buffer));
  return buffers === state.buffers ? state : { ...state, buffers };
}

/** Move the app state along by one {@link FreshAction}. */
export function freshReducer(state: AppState, action: FreshAction): AppState {
  switch (action.type) {
    case 'tabAttention':
      return state.tabAttended === action.attended
        ? state
        : { ...state, tabAttended: action.attended };
    case 'readerAway':
      return inBuffer(state, action.windowId, (buffer) => withAway(buffer, action.away));
    case 'jumpNew':
      return inBuffer(state, action.windowId, withJump);
  }
}

/** The state with the divider of the attended window gone: it is being read. */
export function withAttendedRead(state: AppState): AppState {
  const id = focusedWindowId(state.layout);
  return id !== null && isAttended(state, id) ? inBuffer(state, id, withDividerRead) : state;
}
