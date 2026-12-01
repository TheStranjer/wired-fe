/**
 * The older room a room continues (WFE-412): the `predecessor` of its
 * `m.room.create`, when the account is in that room, so its history can be
 * opened. Pure, so it is tested without a DOM.
 */

import type { AppState } from '../../state/appState';
import { predecessor } from '../../state/matrixRoomInfo';
import { roomOf } from '../../state/roomWindow';
import type { WindowState } from '../../windows/model';

/** The older room a window can open. */
export type OlderRoom = { readonly accountKey: string; readonly roomId: string };

/** The older room the room window {@link win} continues; null when it continues none or the account is not in it. */
export function olderRoom(state: AppState, win: WindowState): OlderRoom | null {
  const { accountKey } = win.ref;
  const room = roomOf(state, win);
  const roomId = room === null ? null : predecessor(room.state);
  if (accountKey === null || roomId === null) {
    return null;
  }
  return state.matrix.get(accountKey)?.rooms.has(roomId) === true ? { accountKey, roomId } : null;
}
