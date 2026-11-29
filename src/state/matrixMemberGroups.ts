/**
 * A room's members as the members window lists them (WFE-379): the joined ones
 * grouped by power level (Admins from 100, Moderators from 50, then Members)
 * and the invited ones last, each named the way the spec asks
 * (./matrixMembersNames) and carrying the presence `/sync` reported, if any.
 * Empty groups are left out and each group is sorted by name.
 */
import { invited, joined } from './matrixMembers';
import { displayNameFor } from './matrixMembersNames';
import type { MatrixPresenceMap } from './matrixPresence';
import { powerLevel } from './matrixRoomPower';
import type { MatrixRoom } from './matrixSyncRoom';
import type { PresenceState } from '../api/matrix/presence';

/** The groups, in listing order. */
export type MemberGroupName = 'admins' | 'moderators' | 'members' | 'invited';

/** One member as a row of the list. */
export type MemberRow = {
  readonly userId: string;
  readonly name: string;
  readonly presence: PresenceState | null;
};

/** One non-empty group of rows. */
export type MemberGroup = { readonly name: MemberGroupName; readonly rows: readonly MemberRow[] };

/** The level from which a joined member is an admin. */
const ADMIN_LEVEL = 100;

/** The level from which a joined member is a moderator. */
const MODERATOR_LEVEL = 50;

/** The groups in listing order. */
const ORDER: readonly MemberGroupName[] = ['admins', 'moderators', 'members', 'invited'];

/** The group a joined member of power {@link level} belongs to. */
function groupOf(level: number): MemberGroupName {
  if (level >= ADMIN_LEVEL) {
    return 'admins';
  }
  return level >= MODERATOR_LEVEL ? 'moderators' : 'members';
}

/** The non-empty groups of {@link room}'s members, with the presence {@link presence} knows. */
export function memberGroups(
  room: MatrixRoom,
  presence: MatrixPresenceMap,
): readonly MemberGroup[] {
  const rows: Record<MemberGroupName, MemberRow[]> = {
    admins: [],
    moderators: [],
    members: [],
    invited: [],
  };
  const add = (name: MemberGroupName, userId: string): void => {
    rows[name].push({
      userId,
      name: displayNameFor(room.members, userId),
      presence: presence.get(userId)?.state ?? null,
    });
  };
  for (const userId of joined(room.members)) {
    add(groupOf(powerLevel(room.state, userId)), userId);
  }
  for (const userId of invited(room.members)) {
    add('invited', userId);
  }
  return ORDER.map((name) => ({
    name,
    rows: rows[name].sort((a, b) => a.name.localeCompare(b.name)),
  })).filter((group) => group.rows.length > 0);
}
