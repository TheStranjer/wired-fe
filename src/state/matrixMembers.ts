/**
 * The members of a Matrix room as `m.room.member` state events describe them
 * (client-server API, `m.room.member`). Pure state: sync and `/members`
 * results go in, the roster comes out. Name display lives in
 * `matrixMembersNames.ts`.
 */

/** The memberships an `m.room.member` event can carry. */
export type MatrixMembership = 'invite' | 'join' | 'knock' | 'leave' | 'ban';

/** What the room knows of one user. */
type MatrixMember = {
  readonly membership: MatrixMembership;
  readonly displayName?: string;
  readonly avatarUrl?: string;
};

/** A room's members, and whether the list is the full one. */
export type MatrixMembers = {
  readonly byUserId: ReadonlyMap<string, MatrixMember>;
  /** True once a `/members` fetch has delivered the full list. */
  readonly complete: boolean;
};

/** The part of a state event this model reads; sync and `/members` events both fit. */
export type MemberEvent = {
  readonly type: string;
  readonly state_key?: string | undefined;
  readonly content: Readonly<Record<string, unknown>>;
};

/** Whether a wire value is one of the memberships. */
function isMembership(value: unknown): value is MatrixMembership {
  return (
    value === 'invite' ||
    value === 'join' ||
    value === 'knock' ||
    value === 'leave' ||
    value === 'ban'
  );
}

/** A room with nobody known yet. */
export function emptyMembers(): MatrixMembers {
  return { byUserId: new Map(), complete: false };
}

/** Reads the member an `m.room.member` event sets, or null when the event is not a usable one. */
function memberOf(content: MemberEvent['content']): MatrixMember | null {
  const { membership, displayname, avatar_url: avatarUrl } = content;
  if (!isMembership(membership)) {
    return null;
  }
  return {
    membership,
    ...(typeof displayname === 'string' && displayname !== '' ? { displayName: displayname } : {}),
    ...(typeof avatarUrl === 'string' && avatarUrl !== '' ? { avatarUrl } : {}),
  };
}

/**
 * The member that `next` replaces `previous` with. A departure (`leave` or
 * `ban`) keeps the name and avatar the member last had where its own content
 * carries none; any other membership stands as sent.
 */
function succeeding(previous: MatrixMember | undefined, next: MatrixMember): MatrixMember {
  const departed = next.membership === 'leave' || next.membership === 'ban';
  return departed ? { ...previous, ...next } : next;
}

/**
 * Applies `m.room.member` events in order; later events win, other events are
 * ignored. A `join` or `invite` takes its own content, so one without a name
 * clears it. A `leave` or `ban`, often sent by someone else with no profile in
 * it, keeps the previous name and avatar, so the departed member's lines do not
 * fall back to the user id.
 */
export function applyMemberEvents(
  members: MatrixMembers,
  events: readonly MemberEvent[],
): MatrixMembers {
  const byUserId = new Map(members.byUserId);
  for (const event of events) {
    const member = event.type === 'm.room.member' ? memberOf(event.content) : null;
    if (member !== null && event.state_key !== undefined && event.state_key !== '') {
      byUserId.set(event.state_key, succeeding(byUserId.get(event.state_key), member));
    }
  }
  return { byUserId, complete: members.complete };
}

/** Folds in the full list a `/members` fetch returned and marks the roster complete. */
export function markComplete(
  members: MatrixMembers,
  fullList: readonly MemberEvent[],
): MatrixMembers {
  return { ...applyMemberEvents(members, fullList), complete: true };
}

/** The ids of the members with the given membership, in the order they were first seen. */
function idsWith(members: MatrixMembers, membership: MatrixMembership): readonly string[] {
  return [...members.byUserId]
    .filter(([, member]) => member.membership === membership)
    .map(([userId]) => userId);
}

/** The user ids of the joined members. */
export function joined(members: MatrixMembers): readonly string[] {
  return idsWith(members, 'join');
}

/** The user ids of the invited members. */
export function invited(members: MatrixMembers): readonly string[] {
  return idsWith(members, 'invite');
}

/** How many members have the given membership. */
export function count(members: MatrixMembers, membership: MatrixMembership): number {
  return idsWith(members, membership).length;
}
