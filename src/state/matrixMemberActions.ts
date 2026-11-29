/**
 * Which membership actions apply to a user in a room (WFE-379): an invite for
 * somebody who is not in it, a kick for somebody who is, a ban for anybody not
 * banned yet, each only when the viewer's power level allows it
 * (./matrixRoomPower). Nothing applies to the viewer themselves.
 */
import type { MatrixMembership } from './matrixMembers';
import { moderationRefusal } from './matrixRoomPower';
import type { MatrixRoom } from './matrixSyncRoom';

/** The membership actions a whois offers. */
export type MemberAction = 'invite' | 'kick' | 'ban';

/** The actions in the order they are offered. */
const ACTIONS: readonly MemberAction[] = ['invite', 'kick', 'ban'];

/** For each action, whether it makes sense for a user in this membership (`undefined`: the room never heard of them). */
const FITS: Readonly<Record<MemberAction, (membership: MatrixMembership | undefined) => boolean>> =
  {
    invite: (membership) =>
      membership === undefined || membership === 'leave' || membership === 'knock',
    kick: (membership) =>
      membership === 'join' || membership === 'invite' || membership === 'knock',
    ban: (membership) => membership !== 'ban',
  };

/** The actions {@link me} may take on {@link userId} in {@link room}, in the order invite, kick, ban. */
export function memberActions(
  room: MatrixRoom,
  me: string,
  userId: string,
): readonly MemberAction[] {
  if (me === userId) {
    return [];
  }
  const membership = room.members.byUserId.get(userId)?.membership;
  return ACTIONS.filter(
    (action) =>
      FITS[action](membership) &&
      moderationRefusal(room.state, me, { action, target: userId }) === null,
  );
}
