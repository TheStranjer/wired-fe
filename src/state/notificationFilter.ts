/**
 * A notifications window's filter as the app state sees it: which one is in
 * force, which the window may offer, what its list asks the server for, and
 * the `relist` transition that empties a scrollback loaded under another
 * query so the first page is asked for again.
 */

import { putBuffer } from './appReducer';
import type { AppState } from './appState';
import { EMPTY_BUFFER } from './buffer';
import { capabilitiesFor, windowAccountKey } from './selectors';
import {
  type NotificationTypeQuery,
  notificationTypeQuery,
} from '../api/endpoints/notificationFilter';
import { type Capabilities, hasFeature } from '../capabilities/capabilities';
import { NOTIFICATION_FILTERS, type NotificationFilter } from '../lib/notificationFilter';

/** Empty window {@link windowId}'s scrollback for the list {@link listKey} names. */
export type RelistAction = {
  readonly type: 'relist';
  readonly windowId: string;
  readonly listKey: string;
};

/** The key of the unfiltered list, which a buffer without a key holds. */
export const UNFILTERED_KEY = '{}';

/** The key naming the list a query asks for. */
export function listKeyOf(query: NotificationTypeQuery): string {
  return JSON.stringify(query);
}

/** What the instance behind window {@link windowId} can do; null while unknown. */
function windowCapabilities(state: AppState, windowId: string): Capabilities | null {
  return capabilitiesFor(state, windowAccountKey(state, windowId));
}

/** Whether the instance behind window {@link windowId} is known to have emoji reactions. */
export function offersReactions(state: AppState, windowId: string): boolean {
  const capabilities = windowCapabilities(state, windowId);
  return capabilities !== null && hasFeature(capabilities, 'emojiReactions');
}

/**
 * The filter in force in window {@link windowId}: its own, else all. A saved
 * `reactions` on an instance known to lack them reads as all.
 */
export function notificationFilterOf(state: AppState, windowId: string): NotificationFilter {
  const filter = state.windows.windows.find((win) => win.id === windowId)?.filter ?? 'all';
  const unsupported =
    filter === 'reactions' &&
    windowCapabilities(state, windowId) !== null &&
    !offersReactions(state, windowId);
  return unsupported ? 'all' : filter;
}

/** The filters window {@link windowId} offers; `reactions` only with the flag, or while in force. */
export function notificationFiltersFor(
  state: AppState,
  windowId: string,
): readonly NotificationFilter[] {
  const reactions =
    offersReactions(state, windowId) || notificationFilterOf(state, windowId) === 'reactions';
  return NOTIFICATION_FILTERS.filter((filter) => filter !== 'reactions' || reactions);
}

/** The type query window {@link windowId}'s list sends. */
export function notificationsQueryFor(state: AppState, windowId: string): NotificationTypeQuery {
  const backend = windowCapabilities(state, windowId)?.backend ?? null;
  return notificationTypeQuery(notificationFilterOf(state, windowId), backend);
}

/**
 * {@link state} with the window's scrollback emptied for another list: lines,
 * selection and paging go, the labels stay. The same state when the buffer
 * already holds that list, or there is none.
 */
export function relistReducer(state: AppState, action: RelistAction): AppState {
  const { windowId, listKey } = action;
  const buffer = state.buffers.get(windowId);
  if (buffer === undefined || (buffer.listKey ?? UNFILTERED_KEY) === listKey) {
    return state;
  }
  const next = { ...EMPTY_BUFFER, labels: buffer.labels, listKey };
  return { ...state, buffers: putBuffer(state.buffers, windowId, next) };
}
