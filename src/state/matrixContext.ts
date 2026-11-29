/**
 * What a room gains from `GET /rooms/{roomId}/context/{eventId}` (WFE-375): the
 * events around one event a hash route points at that the timeline does not
 * hold yet (pure, no I/O). They go before the oldest event held, as a page of
 * older history does, and what lies between them and the held run is marked
 * as a gap, so the "…" shows that events were skipped.
 */
import type { MatrixRoom } from './matrixSyncRoom';
import { prependHistory } from './matrixTimeline';
import type { EventContext } from '../api/matrix/context';

/**
 * {@link room} with the events of {@link context} it does not hold yet placed
 * before its oldest event. The context's `start` token becomes the token to
 * page further back with; a gap is marked between the new events and a held
 * run, using the token that pages back from that run. The same room when the
 * context holds nothing new.
 */
export function applyContext(room: MatrixRoom, context: EventContext): MatrixRoom {
  const { timeline } = room;
  const around = [
    ...[...context.eventsAfter].reverse(),
    ...(context.event === null ? [] : [context.event]),
    ...context.eventsBefore,
  ];
  const fresh = around.filter((event) => !timeline.byId.has(event.event_id));
  if (fresh.length === 0) {
    return room;
  }
  const merged = prependHistory(timeline, fresh, context.start);
  const held = timeline.events.length > 0;
  return {
    ...room,
    timeline: { ...merged, gapBefore: held ? (timeline.gapBefore ?? timeline.backToken) : null },
  };
}
