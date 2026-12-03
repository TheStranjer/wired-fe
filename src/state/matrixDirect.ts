/**
 * The `m.direct` account data (WFE-368): which rooms the user marked as direct
 * messages. The event maps a user id to the rooms shared with them; the app
 * only needs the set of room ids. `/sync` sends the event whole whenever it
 * changes, so the newest one in a response replaces what was known.
 */
import { type MatrixRoomState, stateEvent } from './matrixRoom';
import type { SyncEvent } from '../api/schemas/matrix/syncEvents';

/** A set of room ids with nothing in it. */
export const NO_DIRECT_ROOMS: ReadonlySet<string> = new Set<string>();

/** The room ids of one `m.direct` content: every string in every list, anything else skipped. */
function roomIdsOf(content: Readonly<Record<string, unknown>>): ReadonlySet<string> {
  const ids = new Set<string>();
  for (const rooms of Object.values(content)) {
    for (const room of Array.isArray(rooms) ? rooms : []) {
      if (typeof room === 'string') {
        ids.add(room);
      }
    }
  }
  return ids;
}

/** Whether {@link event} is the `m.direct` event. */
function isDirectEvent(event: SyncEvent): boolean {
  return event.type === 'm.direct';
}

/** Whether {@link events} (a response's global account data) carry the `m.direct` event. */
export function sendsDirect(events: readonly SyncEvent[]): boolean {
  return events.some(isDirectEvent);
}

/**
 * The direct rooms after {@link events} (a response's global account data):
 * the last `m.direct` event wins, and {@link before} stays when there is none.
 */
export function directRoomsAfter(
  before: ReadonlySet<string>,
  events: readonly SyncEvent[],
): ReadonlySet<string> {
  const latest = events.findLast(isDirectEvent);
  return latest === undefined ? before : roomIdsOf(latest.content);
}

/** The room ids `m.direct` {@link content} lists for {@link userId}: strings only, in order. */
export function directRoomsWith(
  content: Readonly<Record<string, unknown>>,
  userId: string,
): readonly string[] {
  const rooms = content[userId];
  return Array.isArray(rooms)
    ? rooms.filter((room): room is string => typeof room === 'string')
    : [];
}

/**
 * `m.direct` {@link content} with {@link roomId} added to {@link userId}'s
 * rooms: every other user, and every room already listed, stays as it was.
 */
export function withDirectRoom(
  content: Readonly<Record<string, unknown>>,
  userId: string,
  roomId: string,
): Readonly<Record<string, unknown>> {
  return { ...content, [userId]: [...directRoomsWith(content, userId), roomId] };
}

/**
 * Who invited {@link me} to a direct chat: the sender of their own member event
 * in the invite state {@link room} when its content says `is_direct: true`;
 * null for any other invite.
 */
export function directInviter(room: MatrixRoomState, me: string): string | null {
  const member = stateEvent(room, 'm.room.member', me);
  return member?.content['is_direct'] === true ? member.sender : null;
}
