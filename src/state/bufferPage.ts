/**
 * A fetched page arriving in one window (AGENTS.md "Windows, like IRC
 * buffers"): statuses, notifications or listens, each put on the scrollback by
 * its own transition (./bufferPosts, ./bufferNotifications, ./bufferListens).
 * What joins at the newer end is noted as new (./attention), and in a window
 * nobody is looking at leaves it unread, highlighted when a line that joined
 * speaks to its account (./bufferUnread). An older page does neither.
 * An action naming a closed window changes nothing.
 */

import { putBuffer } from './appReducer';
import type { AppState } from './appState';
import { noteArrivals } from './attention';
import type { Buffer } from './buffer';
import { addListens } from './bufferListens';
import { addNotificationsAs } from './bufferNotifications';
import { addStatusesAs, type Where } from './bufferPosts';
import { addedLines, markArrivals } from './bufferUnread';
import { windowAccountKey } from './selectors';
import type { Notification } from '../api/schemas/notification';
import type { Scrobble } from '../api/schemas/scrobble';
import type { Status } from '../api/schemas/status';

/** What every page says: which window, and which end of its scrollback it joins. */
type Page = { readonly windowId: string; readonly where: Where };

/** One fetched page, by what it holds, newest first as the API answered it. */
export type PageAction =
  | (Page & { readonly type: 'statuses'; readonly statuses: readonly Status[] })
  | (Page & { readonly type: 'notifications'; readonly notifications: readonly Notification[] })
  | (Page & { readonly type: 'listens'; readonly listens: readonly Scrobble[] });

/** {@link buffer} with the page's lines on it, fetched by {@link accountKey}. */
function joined(buffer: Buffer, action: PageAction, accountKey: string | null): Buffer {
  switch (action.type) {
    case 'statuses':
      return addStatusesAs(accountKey)(buffer, action.statuses, action.where);
    case 'notifications':
      return addNotificationsAs(accountKey)(buffer, action.notifications, action.where);
    case 'listens':
      return addListens(buffer, action.listens, action.where);
  }
}

/** A page of lines joining a window, and the marks it leaves. */
export function applyPage(state: AppState, action: PageAction): AppState {
  const { windowId, where } = action;
  const before = state.buffers.get(windowId);
  if (before === undefined) {
    return state;
  }
  const page = joined(before, action, windowAccountKey(state, windowId));
  const newer = where === 'newer';
  const after = newer ? noteArrivals(state, windowId, { before, after: page }) : page;
  const buffers = putBuffer(state.buffers, windowId, after);
  const windows = markArrivals(state, windowId, newer ? addedLines(before, after) : []);
  if (buffers === state.buffers && windows === state.windows) {
    return state;
  }
  return { ...state, buffers, windows };
}
