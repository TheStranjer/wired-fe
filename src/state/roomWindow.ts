/**
 * The `room` window kind's state side (WFE-367, decision 13): a window shows
 * one Matrix room, `{ kind: 'room', accountKey: <the account>, target: <room
 * id> }`. {@link openRoom} is the app action other code calls to open one,
 * placed; {@link roomOf} reads the room the sync engine filled into the
 * `matrix` slice, null until the first `/sync` that names it has arrived.
 */

import type { AppState } from './appState';
import type { MatrixRoom } from './matrixSyncRoom';
import type { OpenAction, Placement } from './placement';
import type { AppAction } from './reducer';
import { accountByKey, capabilitiesFor } from './selectors';
import type { MatrixSession } from '../api/matrix/request';
import type { WindowState } from '../windows/model';

/** The transition that opens (or activates) the window of room {@link roomId}, titled by the id until its name is known. */
export function roomOpen(accountKey: string, roomId: string): OpenAction {
  return { type: 'open', ref: { kind: 'room', accountKey, target: roomId }, title: roomId };
}

/**
 * The app action that opens room {@link roomId} of account {@link accountKey}
 * and shows it as {@link placement} says (decision 13). A room already open
 * keeps its window, which is only shown again.
 */
export function openRoom(accountKey: string, roomId: string, placement: Placement): AppAction {
  return { type: 'openPlaced', action: roomOpen(accountKey, roomId), placement };
}

/** The room {@link win} shows, or null when it is not a room window or `/sync` has not delivered the room. */
export function roomOf(state: AppState, win: WindowState): MatrixRoom | null {
  const { accountKey, target } = win.ref;
  if (win.ref.kind !== 'room' || accountKey === null || target === null) {
    return null;
  }
  return state.matrix.get(accountKey)?.rooms.get(target) ?? null;
}

/** The id of the event a hash route pointed room window {@link win} at (WFE-375), or null for none. */
export function roomFocus(state: AppState, win: WindowState): string | null {
  const { accountKey, target } = win.ref;
  if (win.ref.kind !== 'room' || accountKey === null || target === null) {
    return null;
  }
  return state.matrix.get(accountKey)?.focus.get(target) ?? null;
}

/** The Matrix user id of account {@link accountKey}, or the empty string when it has no Matrix identity. */
export function matrixUserId(state: AppState, accountKey: string | null): string {
  return accountByKey(state, accountKey)?.matrix?.userId ?? '';
}

/** The homeserver connection media loads through for {@link accountKey}; null when it has no Matrix homeserver. */
export function matrixMediaSession(
  state: AppState,
  accountKey: string | null,
): MatrixSession | null {
  const account = accountByKey(state, accountKey);
  const baseUrl = capabilitiesFor(state, accountKey)?.matrix?.baseUrl;
  return account === null || baseUrl === undefined ? null : { baseUrl, token: account.token };
}
