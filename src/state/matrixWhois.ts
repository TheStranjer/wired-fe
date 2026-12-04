/**
 * `/whois` for a Matrix user (WFE-379): the id that tells one from a fedi
 * handle, the profile window it opens and the rooms the viewer shares with
 * the user. The window is a `profile` window whose target is the user id,
 * followed by a space and the id of the room that was focused when it was
 * asked for, which decides the actions it offers (invite, kick, ban). Neither
 * a Matrix user id nor a room id holds a space, so the target splits cleanly.
 */

import type { AppState } from './appState';
import { memberActions } from './matrixMemberActions';
import type { MemberAction } from './matrixMemberActions';
import type { MatrixPresence } from './matrixPresence';
import { superseded } from './matrixRoomInfo';
import { roomName } from './matrixRoomName';
import type { MatrixRoom } from './matrixSyncRoom';
import type { OpenAction } from './placement';
import { matrixUserId } from './roomWindow';

/** `@local:server`: the local part holds no colon, at sign or space; the server may hold a port. */
const MATRIX_USER_ID = /^@[^\s:@]+:\S+$/u;

/** Whether {@link word} is a Matrix user id rather than a fedi handle (`@user@host`). */
export function isMatrixUserId(word: string): boolean {
  return MATRIX_USER_ID.test(word);
}

/** What a Matrix whois window is about. */
export type WhoisTarget = {
  readonly userId: string;
  /** The room that was focused when the window opened, if one was. */
  readonly roomId: string | null;
};

/** The transition that opens the whois window of {@link target} for the account {@link accountKey}, titled by the user id. */
export function matrixWhoisOpen(accountKey: string, target: WhoisTarget): OpenAction {
  return {
    type: 'open',
    ref: {
      kind: 'profile',
      accountKey,
      target: target.roomId === null ? target.userId : `${target.userId} ${target.roomId}`,
    },
    title: target.userId,
  };
}

/** The whois target a profile window's target holds, or null when it holds an account id instead (a fedi profile). */
export function parseWhoisTarget(target: string): WhoisTarget | null {
  const space = target.indexOf(' ');
  const userId = space === -1 ? target : target.slice(0, space);
  const roomId = space === -1 ? null : target.slice(space + 1);
  return isMatrixUserId(userId) ? { userId, roomId } : null;
}

/** The Matrix whois window {@link windowId} is, or null when it is not open or its target is a fedi account id. */
export function whoisTargetOf(state: AppState, windowId: string): WhoisTarget | null {
  const target = state.windows.windows.find((win) => win.id === windowId)?.ref.target ?? null;
  return target === null ? null : parseWhoisTarget(target);
}

/** A room two users share, named as the viewer sees it. */
export type SharedRoom = { readonly roomId: string; readonly name: string };

/**
 * The joined rooms of {@link accountKey} that {@link userId} has joined too, by
 * name; a room upgraded to one the account has joined is left out.
 */
export function sharedRooms(
  state: AppState,
  accountKey: string | null,
  userId: string,
): readonly SharedRoom[] {
  const me = matrixUserId(state, accountKey);
  const joined = accountKey === null ? undefined : state.matrix.get(accountKey)?.rooms;
  const rooms = joined ?? new Map<string, MatrixRoom>();
  return [...rooms]
    .filter(
      ([, room]) =>
        room.members.byUserId.get(userId)?.membership === 'join' && !superseded(room, rooms),
    )
    .map(([roomId, room]) => ({ roomId, name: roomName(room.state, me) }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** What `/sync` last said of {@link userId}'s presence for {@link accountKey}; null when it said nothing. */
export function presenceOf(
  state: AppState,
  accountKey: string | null,
  userId: string,
): MatrixPresence | null {
  const account = accountKey === null ? undefined : state.matrix.get(accountKey);
  return account?.presence.get(userId) ?? null;
}

/**
 * The number (as `/win` counts) of the open window of the room that was
 * focused when the whois was asked for, or null when there was none or it has
 * been closed. The moderation commands act on the focused room window, so an
 * action button focuses this one first.
 */
export function roomWindowNumber(
  state: AppState,
  accountKey: string | null,
  target: WhoisTarget,
): number | null {
  const index = state.windows.windows.findIndex(
    (win) =>
      win.ref.kind === 'room' &&
      win.ref.accountKey === accountKey &&
      win.ref.target === target.roomId,
  );
  return index === -1 ? null : index + 1;
}

/** The membership actions the account may take on {@link target}'s user in the room that was focused; none without such a room open. */
export function whoisActions(
  state: AppState,
  accountKey: string | null,
  target: WhoisTarget,
): readonly MemberAction[] {
  const account = accountKey === null ? undefined : state.matrix.get(accountKey);
  const room = target.roomId === null ? undefined : account?.rooms.get(target.roomId);
  return room === undefined || roomWindowNumber(state, accountKey, target) === null
    ? []
    : memberActions(room, matrixUserId(state, accountKey), target.userId);
}
