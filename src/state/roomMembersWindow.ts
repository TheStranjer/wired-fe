/**
 * The `roomMembers` window kind's state side (WFE-379, decision 13): who is in
 * one Matrix room, `{ kind: 'roomMembers', accountKey: <the account>, target:
 * <room id> }`. {@link roomMembersOpen} is the transition `/members` and the
 * room header's member count ask for; {@link roomOfWindow} names the room a
 * room or members window is about, which `/members` and the whois actions use
 * as "the focused room".
 */

import type { AppState } from './appState';
import type { MatrixPresenceMap } from './matrixPresence';
import { roomName } from './matrixRoomName';
import type { MatrixRoom } from './matrixSyncRoom';
import type { OpenAction } from './placement';
import { matrixUserId } from './roomWindow';
import type { WindowState } from '../windows/model';

/** A room of one account. */
export type RoomRef = { readonly accountKey: string; readonly roomId: string };

/** The room of {@link ref} as `/sync` delivered it, or null when it has not. */
function roomById(state: AppState, ref: RoomRef): MatrixRoom | null {
  return state.matrix.get(ref.accountKey)?.rooms.get(ref.roomId) ?? null;
}

/**
 * The transition that opens the members window of {@link ref}, titled
 * `members:<room name>` (the room id until `/sync` has delivered the room).
 */
export function roomMembersOpen(state: AppState, ref: RoomRef): OpenAction {
  const room = roomById(state, ref);
  const name =
    room === null ? ref.roomId : roomName(room.state, matrixUserId(state, ref.accountKey));
  return {
    type: 'open',
    ref: { kind: 'roomMembers', accountKey: ref.accountKey, target: ref.roomId },
    title: `members:${name}`,
  };
}

/** The room {@link win} is about when it is a room window or a members window; null for any other window. */
export function roomOfWindow(win: WindowState): RoomRef | null {
  const { kind, accountKey, target } = win.ref;
  const about = kind === 'room' || kind === 'roomMembers';
  return about && accountKey !== null && target !== null ? { accountKey, roomId: target } : null;
}

/** A room a window is about, as `/sync` delivered it. */
export type LoadedRoom = {
  readonly target: RoomRef;
  readonly room: MatrixRoom;
  /** What `/sync` last said of each user's presence, for the account that owns the room. */
  readonly presence: MatrixPresenceMap;
};

/** The room {@link win} is about, or null when it is about none or `/sync` has not delivered it. */
export function loadedRoom(state: AppState, win: WindowState): LoadedRoom | null {
  const target = roomOfWindow(win);
  const account = target === null ? undefined : state.matrix.get(target.accountKey);
  const room = target === null ? undefined : account?.rooms.get(target.roomId);
  if (target === null || account === undefined || room === undefined) {
    return null;
  }
  return { target, room, presence: account.presence };
}
