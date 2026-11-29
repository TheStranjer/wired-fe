/**
 * The two ways events reach a room's timeline: new ones from `/sync` and older
 * ones from `/messages`. Both de-duplicate by `event_id`.
 */
import { confirmLocalEcho } from './matrixTimelineEcho';
import {
  capTimeline,
  MAX_TIMELINE_EVENTS,
  type MatrixTimeline,
  sentEntry,
  type TimelineEvent,
} from './matrixTimelineTypes';

/** The `timeline` of a joined room in a `/sync` response. */
export type SyncTimeline = {
  readonly events: readonly TimelineEvent[];
  readonly limited: boolean;
  readonly prevBatch: string | null | undefined;
};

/** The timeline with `event` after its newest event, unless it is already there. */
function append(timeline: MatrixTimeline, event: TimelineEvent): MatrixTimeline {
  if (timeline.byId.has(event.event_id)) {
    return timeline;
  }
  const confirmed = confirmLocalEcho(timeline, event);
  if (confirmed !== timeline) {
    return confirmed;
  }
  return {
    ...timeline,
    events: [...timeline.events, event.event_id],
    byId: new Map(timeline.byId).set(event.event_id, sentEntry(event)),
  };
}

/**
 * Adds a `/sync` batch of new events. A `limited` batch with a `prevBatch`
 * skipped events: the old ones stay and `gapBefore` records the token that
 * pages the gap. On a timeline with no events there is no gap, and the token
 * becomes the `backToken`. A synced event that answers an echo replaces it in
 * place; one already held is ignored.
 */
export function appendSync(timeline: MatrixTimeline, batch: SyncTimeline): MatrixTimeline {
  const token = batch.prevBatch ?? null;
  const empty = timeline.events.length === 0;
  const start: MatrixTimeline = {
    ...timeline,
    gapBefore: batch.limited && !empty && token !== null ? token : timeline.gapBefore,
    backToken: empty && token !== null ? token : timeline.backToken,
  };
  return capTimeline(batch.events.reduce(append, start), token);
}

/**
 * Adds a page of older events from `/messages` (`dir=b`, so `chunk` runs newest
 * first) before the oldest one held. It stops at the first event already held:
 * the rest is known. `end` becomes the `backToken`, null when the room starts
 * there. Pages that would pass the cap are cut to fit, keeping the newest.
 */
export function prependHistory(
  timeline: MatrixTimeline,
  chunk: readonly TimelineEvent[],
  end: string | null,
): MatrixTimeline {
  const known = chunk.findIndex((event) => timeline.byId.has(event.event_id));
  const fresh = known < 0 ? chunk : chunk.slice(0, known);
  const room = Math.max(0, MAX_TIMELINE_EVENTS - timeline.events.length);
  const older = fresh.slice(0, room).reverse();
  const byId = new Map(timeline.byId);
  for (const event of older) {
    byId.set(event.event_id, sentEntry(event));
  }
  return {
    ...timeline,
    events: [...older.map((event) => event.event_id), ...timeline.events],
    byId,
    backToken: older.length < fresh.length ? timeline.backToken : end,
  };
}
