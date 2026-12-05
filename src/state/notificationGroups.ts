/**
 * Grouped notification cards (decision 15): favourites, boosts and reactions
 * on one post shown as one. A view over a buffer's lines, never a change to
 * them: the buffer keeps every notification, so labels, dismissing, unread
 * counts and markers stay per notification. Pure.
 */

import type { LineData, NotificationLineData } from './buffer';
import type { NotificationKind } from '../api/schemas/notification';

/** A kind that groups; every other kind stays one line each. */
export type GroupedKind = Extract<NotificationKind, 'favourite' | 'reblog' | 'reaction'>;

/** Whether notifications of `kind` group. */
function groups(kind: NotificationKind): kind is GroupedKind {
  return kind === 'favourite' || kind === 'reblog' || kind === 'reaction';
}

/** Two or more notifications of one kind about one post (and, for reactions, one emoji). */
export type NotificationGroup = {
  readonly kind: 'group';
  /** Identity stable while members join; also its entry in the buffer's `revealed` when expanded. */
  readonly key: string;
  /** What every member did. */
  readonly did: GroupedKind;
  /** The post every member is about. */
  readonly statusId: string;
  /** The member whose position, time and label the group shows. */
  readonly newest: NotificationLineData;
  /** Every member, newest first. */
  readonly lines: readonly NotificationLineData[];
};

/** A line that may group, with the group it belongs to. */
type Member = {
  readonly line: NotificationLineData;
  readonly key: string;
  readonly did: GroupedKind;
  readonly statusId: string;
};

/** `line` as a member of a group; null for a line that never groups. */
function memberOf(line: LineData): Member | null {
  if (line.kind !== 'notification') {
    return null;
  }
  const { kind, status, emoji } = line.notification;
  if (!groups(kind) || status === null) {
    return null;
  }
  // The account is part of it: two instances may give two posts the same id.
  const parts = [line.accountKey, kind, status.id, kind === 'reaction' ? emoji : null];
  return { line, key: `group:${JSON.stringify(parts)}`, did: kind, statusId: status.id };
}

/**
 * `items` (oldest first) with each set of two or more members folded into one
 * group at the position of its newest; everything else stays as it is.
 */
export function groupNotifications(
  items: readonly LineData[],
): readonly (LineData | NotificationGroup)[] {
  const members = items.map(memberOf);
  const found = new Map<string, NotificationLineData[]>();
  for (const member of members) {
    if (member !== null) {
      const lines = found.get(member.key) ?? [];
      lines.push(member.line);
      found.set(member.key, lines);
    }
  }
  return items.flatMap((item, index): readonly (LineData | NotificationGroup)[] => {
    const member = members[index] ?? null;
    const lines = member === null ? undefined : found.get(member.key);
    if (member === null || lines === undefined || lines.length < 2) {
      return [item];
    }
    const { line: newest, key, did, statusId } = member;
    return lines.at(-1) === newest
      ? [{ kind: 'group', key, did, statusId, newest, lines: lines.toReversed() }]
      : [];
  });
}
