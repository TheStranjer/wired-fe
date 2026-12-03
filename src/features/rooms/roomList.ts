/**
 * What the rooms window lists (WFE-368): one account's invites, direct
 * messages and other rooms, from the `matrix` slice. Each joined room is a row
 * with its name, unread count and highlight mark; the lists are sorted by the
 * newest event, then by name. Pure, so it is tested without a DOM.
 */

import { directInviter } from '../../state/matrixDirect';
import { stateEvent } from '../../state/matrixRoom';
import { isDirect, tombstone } from '../../state/matrixRoomInfo';
import { inviteName, roomName } from '../../state/matrixRoomName';
import type { MatrixAccountState, MatrixInvite } from '../../state/matrixSync';
import type { MatrixRoom } from '../../state/matrixSyncRoom';

/** One joined room as the list shows it. */
export type RoomRow = {
  readonly roomId: string;
  readonly name: string;
  /** `notification_count`: what is unread. */
  readonly unread: number;
  /** Whether something unread mentions the user (`highlight_count` above 0). */
  readonly highlight: boolean;
  /** Whether the room was upgraded to another room the account has not joined (WFE-412). */
  readonly replaced: boolean;
  /** When the newest event of the room happened (`origin_server_ts`); 0 for a room with none. */
  readonly activity: number;
};

/** One invite as the list shows it. */
export type InviteRow = {
  readonly roomId: string;
  readonly name: string;
  /** Who invited the user (a Matrix user id); empty when the invite does not say. */
  readonly inviter: string;
  /** Whether the invite is to a direct chat (`is_direct` on the user's own member event). */
  readonly isDirect: boolean;
};

/** The three groups of the list. */
export type RoomGroups = {
  readonly invites: readonly InviteRow[];
  readonly direct: readonly RoomRow[];
  readonly rooms: readonly RoomRow[];
};

/**
 * The later `origin_server_ts` of the room's last entry and its newest synced
 * one (a failed echo stays last however old it gets); 0 when it has none.
 */
function activityOf(room: MatrixRoom): number {
  const { events, byId } = room.timeline;
  const sent = events.findLast((id) => byId.get(id)?.state === 'sent');
  const times = [events.at(-1), sent].map((id) => byId.get(id ?? '')?.event.origin_server_ts ?? 0);
  return Math.max(...times);
}

/** The room {@link room} was replaced by; null when it was not replaced. */
function replacementOf(room: MatrixRoom): string | null {
  return tombstone(room.state)?.replacementRoom ?? null;
}

/** Whether {@link room} was replaced by a room that is among {@link rooms}, the ones the account has joined. */
function superseded(room: MatrixRoom, rooms: ReadonlyMap<string, MatrixRoom>): boolean {
  const next = replacementOf(room);
  return next !== null && rooms.has(next);
}

/** The row of a joined room, named for {@link me}. */
function rowOf(room: MatrixRoom, me: string): RoomRow {
  return {
    roomId: room.state.roomId,
    name: roomName(room.state, me),
    unread: room.notificationCount,
    highlight: room.highlightCount > 0,
    replaced: replacementOf(room) !== null,
    activity: activityOf(room),
  };
}

/** Most recent activity first, then by name. */
function byActivityThenName(a: RoomRow, b: RoomRow): number {
  const newer = b.activity - a.activity;
  return newer === 0 ? a.name.localeCompare(b.name) : newer;
}

/** The row of an invite: its name, who sent it and whether it is direct (from the user's own member event). */
function inviteOf(invite: MatrixInvite, me: string): InviteRow {
  return {
    roomId: invite.state.roomId,
    name: inviteName(invite.state, me),
    inviter: stateEvent(invite.state, 'm.room.member', me)?.sender ?? '',
    isDirect: directInviter(invite.state, me) !== null,
  };
}

/** The sorted rows of {@link rooms}, named for {@link me}. */
function sortedRows(rooms: readonly MatrixRoom[], me: string): readonly RoomRow[] {
  return rooms.map((room) => rowOf(room, me)).sort(byActivityThenName);
}

/** An account `/sync` has said nothing about yet. */
const NO_ACCOUNT: MatrixAccountState = {
  rooms: new Map(),
  invites: new Map(),
  direct: new Set<string>(),
  presence: new Map(),
  focus: new Map(),
  pending: new Set<string>(),
  awaitingFirstSync: false,
};

/**
 * The groups of {@link account} as {@link me} sees them: invites by name,
 * direct messages (the rooms `m.direct` lists) and every other room by
 * activity then name. No account yet has no rows. A room that was replaced
 * (WFE-412) is hidden once the account has joined its replacement, and
 * otherwise listed with `replaced` set.
 */
export function roomGroups(account: MatrixAccountState | undefined, me: string): RoomGroups {
  const { rooms, invites, direct } = account ?? NO_ACCOUNT;
  const joined = [...rooms.values()].filter((room) => !superseded(room, rooms));
  const isDm = (room: MatrixRoom): boolean => isDirect(room.state, direct);
  return {
    invites: [...invites.values()]
      .map((invite) => inviteOf(invite, me))
      .sort((a, b) => a.name.localeCompare(b.name)),
    direct: sortedRows(joined.filter(isDm), me),
    rooms: sortedRows(
      joined.filter((room) => !isDm(room)),
      me,
    ),
  };
}
