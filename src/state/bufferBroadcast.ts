/**
 * The buffer actions every scrollback hears, not just one window's: an edited
 * or deleted status. A status the reader bookmarked or unbookmarked is the
 * same news with the account that did it named, so that account's open
 * bookmarks windows also gain or lose the line (WFE-464). As everywhere in
 * src/state the very same state comes back when nothing changes.
 */

import type { AppState } from './appState';
import type { Buffer } from './buffer';
import { deleteStatus, editStatus } from './bufferFeed';
import { addStatusesAs, removeStatus } from './bufferPosts';
import type { Status } from '../api/schemas/status';

/** A status every window that shows it has to hear about. */
export type BroadcastAction =
  | {
      readonly type: 'statusUpdated';
      readonly status: Status;
      /** The account whose bookmark toggle answered with this status; absent otherwise. */
      readonly bookmarkedBy?: string;
    }
  | { readonly type: 'statusDeleted'; readonly id: string };

/** The broadcast types, every one named, so a new action must say where it goes. */
const BROADCAST_TYPES: Record<BroadcastAction['type'], true> = {
  statusUpdated: true,
  statusDeleted: true,
};

/** The changed {@link status}; {@link bookmarkedBy} names whose bookmarks it moved, or null. */
export function statusUpdatedAction(status: Status, bookmarkedBy: string | null): BroadcastAction {
  return { type: 'statusUpdated', status, ...(bookmarkedBy === null ? {} : { bookmarkedBy }) };
}

/** Whether every scrollback hears this action, not just one window's. */
export function isBroadcast(action: { readonly type: string }): action is BroadcastAction {
  return Object.hasOwn(BROADCAST_TYPES, action.type);
}

/** An edited or deleted status, reported to every scrollback showing it. */
export function applyBroadcast(state: AppState, action: BroadcastAction): AppState {
  if (action.type === 'statusDeleted') {
    return applyEveryBuffer(state, (buffer) => deleteStatus(buffer, action.id));
  }
  const edited = applyEveryBuffer(state, (buffer) => editStatus(buffer, action.status));
  return action.bookmarkedBy === undefined
    ? edited
    : applyBookmark(edited, action.bookmarkedBy, action.status);
}

/** The buffers with one transition applied to every window's own. */
function applyEveryBuffer(
  state: AppState,
  show: (buffer: Buffer, windowId: string) => Buffer,
): AppState {
  const buffers = new Map<string, Buffer>();
  let changed = false;
  for (const [id, buffer] of state.buffers) {
    const next = show(buffer, id);
    changed = changed || next !== buffer;
    buffers.set(id, next);
  }
  return changed ? { ...state, buffers } : state;
}

/**
 * A bookmarks buffer after its account toggled {@link status}: an unbookmarked
 * post leaves, a bookmarked one joins at the bottom. A list not loaded yet
 * takes nothing, so its first page keeps the instance's order.
 */
function followed(buffer: Buffer, accountKey: string, status: Status): Buffer {
  if (!status.bookmarked) {
    return removeStatus(buffer, status.id);
  }
  return buffer.load === 'loaded' ? addStatusesAs(accountKey)(buffer, [status], 'newer') : buffer;
}

/** The open bookmarks windows of {@link accountKey} follow its toggle of {@link status}. */
function applyBookmark(state: AppState, accountKey: string, status: Status): AppState {
  const own = new Set(
    state.windows.windows
      .filter((win) => win.ref.kind === 'bookmarks' && win.ref.accountKey === accountKey)
      .map((win) => win.id),
  );
  return applyEveryBuffer(state, (buffer, windowId) =>
    own.has(windowId) ? followed(buffer, accountKey, status) : buffer,
  );
}
