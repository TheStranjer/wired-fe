/**
 * The `m.direct` account data (WFE-368): which rooms the user marked as direct
 * messages. The event maps a user id to the rooms shared with them; the app
 * only needs the set of room ids. `/sync` sends the event whole whenever it
 * changes, so the newest one in a response replaces what was known.
 */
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
