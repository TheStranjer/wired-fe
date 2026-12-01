/**
 * Who is in a Matrix room, as its `m.room.member` state events say: member
 * counts and the display names the room name is built from (spec: "Calculating
 * the display name for a room").
 */
import { type MatrixRoomState, stateEvent, stringField } from './matrixRoom';
import { parseMatrixUserId } from '../lib/matrixUserId';

/** The `m.room.member` events of the room. */
function memberEvents(room: MatrixRoomState): readonly { stateKey: string; membership: string }[] {
  return [...(room.stateEvents.get('m.room.member')?.values() ?? [])].map((event) => ({
    stateKey: event.stateKey,
    membership: stringField(event.content, 'membership') ?? '',
  }));
}

/** How many members have {@link membership}, by the member events. */
function countMembers(room: MatrixRoomState, membership: string): number {
  return memberEvents(room).filter((member) => member.membership === membership).length;
}

/** The joined and the invited member counts: the summary's when it sent them, else counted from the member events. */
export function memberCounts(room: MatrixRoomState): { joined: number; invited: number } {
  const { joinedMemberCount, invitedMemberCount } = room.summary;
  return {
    joined: joinedMemberCount ?? countMembers(room, 'join'),
    invited: invitedMemberCount ?? countMembers(room, 'invite'),
  };
}

/** The display name a member set, when it set a non-empty one. */
function ownName(room: MatrixRoomState, userId: string): string | undefined {
  const name = stringField(stateEvent(room, 'm.room.member', userId)?.content, 'displayname');
  return name === undefined || name === '' ? undefined : name;
}

/** How many of the room's present members, or of {@link extra}, use {@link name}. */
function nameUses(room: MatrixRoomState, extra: readonly string[], name: string): number {
  const present = memberEvents(room)
    .filter((member) => member.membership === 'join' || member.membership === 'invite')
    .map((member) => member.stateKey);
  return [...new Set([...present, ...extra])].filter((userId) => ownName(room, userId) === name)
    .length;
}

/**
 * The name to show for each of {@link userIds}: the display name, or the
 * localpart of the user id (`sam` for `@sam:server`) when there is none, or
 * the whole id when it is not a Matrix user id. Two members with one display
 * name each get the user id in parentheses after it.
 */
export function displayNames(room: MatrixRoomState, userIds: readonly string[]): string[] {
  return userIds.map((userId) => {
    const name = ownName(room, userId);
    if (name === undefined) {
      return parseMatrixUserId(userId)?.localpart ?? userId;
    }
    return nameUses(room, userIds, name) > 1 ? `${name} (${userId})` : name;
  });
}
