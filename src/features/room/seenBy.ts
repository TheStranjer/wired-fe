/**
 * Who has seen the reader's last message in a room (WFE-377): the other users
 * whose `m.read` receipt is on that message or on any event after it. Pure.
 */

import { isStateLine, type RoomItem } from './roomItems';
import { displayNameFor } from '../../state/matrixMembersNames';
import type { MatrixRoom } from '../../state/matrixSyncRoom';

/** The reader's last message and the names of the users who have seen it. */
export type SeenBy = {
  /** The event id of the reader's last message. */
  readonly eventId: string;
  /** Display names, sorted; never empty. */
  readonly names: readonly string[];
};

/** The event id of the reader's last message the server has, or null when there is none. */
function lastOwnEventId(items: readonly RoomItem[]): string | null {
  const own = items.findLast(
    (item) => !isStateLine(item) && item.isOwn && !item.pending && !item.failed,
  );
  return own?.eventId ?? null;
}

/**
 * The users, other than {@link me}, who have read up to the reader's last
 * message of {@link items}; null when it has none or nobody has seen it. A
 * receipt on an event the timeline does not hold says nothing about where the
 * user stands, so it does not count.
 */
export function seenBy(room: MatrixRoom, items: readonly RoomItem[], me: string): SeenBy | null {
  const eventId = lastOwnEventId(items);
  if (eventId === null) {
    return null;
  }
  const { events } = room.timeline;
  const mine = events.indexOf(eventId);
  const names = [...room.receipts]
    .filter(([userId, read]) => userId !== me && events.indexOf(read) >= mine)
    .map(([userId]) => displayNameFor(room.members, userId))
    .sort((a, b) => a.localeCompare(b));
  return names.length === 0 ? null : { eventId, names };
}
