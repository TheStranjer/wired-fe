/**
 * `m.room.member` events as lines (client-server API, "m.room.member"): what
 * a membership transition reads as, from the membership before (`prev`) and
 * after, and who caused it.
 */
import { textField } from './stateFields';
import type { MembershipChange, StateContent, StateContext } from './stateTypes';
import { t } from '../../i18n/translate';
import { displayNameFor } from '../../state/matrixMembersNames';

/** What an `m.room.member` event did. */
type MemberKind =
  | 'avatar'
  | 'ban'
  | 'invite'
  | 'join'
  | 'kick'
  | 'knock'
  | 'leave'
  | 'reject'
  | 'rename'
  | 'revoke'
  | 'unban'
  | 'unname';

/** A joined member whose profile changed: the name wins over the avatar; null when neither did. */
function profileKind({ event, prev }: StateContext): 'avatar' | 'rename' | 'unname' | null {
  const name = textField(event.content, 'displayname');
  if (name !== textField(prev, 'displayname')) {
    return name === undefined ? 'unname' : 'rename';
  }
  return textField(event.content, 'avatar_url') === textField(prev, 'avatar_url') ? null : 'avatar';
}

/** What leaving was, given the membership before it and whether the user acted on themselves. */
function leaveKind(before: string | undefined, isSelf: boolean): MemberKind | null {
  if (before === 'leave') {
    return null;
  }
  if (before === 'ban') {
    return 'unban';
  }
  if (isSelf) {
    return before === 'invite' ? 'reject' : 'leave';
  }
  return before === 'invite' ? 'revoke' : 'kick';
}

/** The memberships whose kind does not depend on what came before. */
const PLAIN_KINDS: ReadonlyMap<string, MemberKind> = new Map<string, MemberKind>([
  ['invite', 'invite'],
  ['knock', 'knock'],
  ['ban', 'ban'],
]);

/** The kind of {@link context}'s event, or null when it changes nothing worth a line. */
function memberKind(context: StateContext): MemberKind | null {
  const before = textField(context.prev, 'membership');
  const next = textField(context.event.content, 'membership') ?? '';
  if (next === 'join') {
    return before === 'join' ? profileKind(context) : 'join';
  }
  if (next === 'leave') {
    return leaveKind(before, context.event.sender === context.stateKey);
  }
  return PLAIN_KINDS.get(next) ?? null;
}

/** The name of the member the event is about. */
function subject({ members, stateKey }: StateContext): string {
  return displayNameFor(members, stateKey);
}

/** The display name {@link content} holds, else the user id. */
function nameIn(content: StateContent, stateKey: string): string {
  return textField(content, 'displayname') ?? stateKey;
}

/** The name the member had before the event: the earlier display name, else the user id. */
function oldName({ prev, stateKey }: StateContext): string {
  return nameIn(prev, stateKey);
}

/** "{name} was kicked by {by}", with the reason when the event has one. */
function removal(context: StateContext, kind: 'banned' | 'kicked'): string {
  const values = { name: subject(context), by: context.by };
  const reason = textField(context.event.content, 'reason');
  if (reason === undefined) {
    return t(`matrix.member_${kind}`, values);
  }
  return t(`matrix.member_${kind}_reason`, { ...values, reason });
}

/** The line of each kind. */
const MEMBER_TEXTS: Readonly<Record<MemberKind, (context: StateContext) => string>> = {
  avatar: (c) => t('matrix.member_avatar', { name: subject(c) }),
  ban: (c) => removal(c, 'banned'),
  invite: (c) => t('matrix.member_invited', { name: subject(c), by: c.by }),
  join: (c) => t('matrix.member_joined', { name: subject(c) }),
  kick: (c) => removal(c, 'kicked'),
  knock: (c) => t('matrix.member_knocked', { name: subject(c) }),
  leave: (c) => t('matrix.member_left', { name: subject(c) }),
  reject: (c) => t('matrix.member_rejected', { name: subject(c) }),
  rename: (c) =>
    t('matrix.member_renamed', {
      old: oldName(c),
      name: nameIn(c.event.content, c.stateKey),
    }),
  revoke: (c) => t('matrix.member_invite_revoked', { name: subject(c), by: c.by }),
  unban: (c) => t('matrix.member_unbanned', { name: subject(c) }),
  unname: (c) => t('matrix.member_name_removed', { name: oldName(c) }),
};

/** The line for an `m.room.member` event, or null when nothing about the membership or profile changed. */
export function memberText(context: StateContext): string | null {
  const kind = memberKind(context);
  return kind === null ? null : MEMBER_TEXTS[kind](context);
}

/** What each kind does to the roster: brings someone in, takes someone out, or neither. */
const MEMBERSHIP_CHANGES: Readonly<Record<MemberKind, MembershipChange | null>> = {
  avatar: null,
  ban: 'left',
  invite: null,
  join: 'joined',
  kick: 'left',
  knock: null,
  leave: 'left',
  reject: null,
  rename: null,
  revoke: null,
  unban: null,
  unname: null,
};

/** Whether the event brought the member in or took them out; null for every other change. */
export function membershipChangeOf(context: StateContext): MembershipChange | null {
  const kind = memberKind(context);
  return kind === null ? null : MEMBERSHIP_CHANGES[kind];
}
