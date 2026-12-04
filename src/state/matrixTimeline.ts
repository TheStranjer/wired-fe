/**
 * The ways events reach a room's timeline: new ones from `/sync`, and older
 * ones from `/messages`, either before the oldest event held or into a gap.
 * All de-duplicate by `event_id`. New events go in the server's order above
 * the local echoes, which stay at the bottom until the server confirms them:
 * a copy with the echo's `unsigned.transaction_id`, or with the event id its
 * send was given, does that from any of them.
 */
import { confirmLocalEcho } from './matrixTimelineEcho';
import { applyRedaction } from './matrixTimelineEdit';
import {
  capTimeline,
  insertSynced,
  MAX_TIMELINE_EVENTS,
  type MatrixTimeline,
  sentEntry,
  syncedEnd,
  type TimelineEvent,
} from './matrixTimelineTypes';

/** The `timeline` of a joined room in a `/sync` response. */
export type SyncTimeline = {
  readonly events: readonly TimelineEvent[];
  readonly limited: boolean;
  readonly prevBatch: string | null | undefined;
};

/** The timeline with `event` after its newest synced event; a redaction also strips the event it removes. */
function push(timeline: MatrixTimeline, event: TimelineEvent): MatrixTimeline {
  const added = {
    ...timeline,
    events: insertSynced(timeline.events, timeline.byId, event.event_id),
    byId: new Map(timeline.byId).set(event.event_id, sentEntry(event)),
  };
  return event.type === 'm.room.redaction' ? applyRedaction(added, event) : added;
}

/**
 * The timeline with `event` after its newest synced event, unless it is already
 * there. Either way, the echo it answers is dropped.
 */
function append(timeline: MatrixTimeline, event: TimelineEvent): MatrixTimeline {
  const confirmed = confirmLocalEcho(timeline, event);
  return confirmed.byId.has(event.event_id) ? confirmed : push(confirmed, event);
}

/**
 * Adds a `/sync` batch of new events. A `limited` batch with a `prevBatch`
 * skipped events: the old ones stay and `gapBefore` records the token that
 * pages the gap, anchored at the batch's first event, held already or not (null
 * for a batch with no events): the token pages back from there. On a timeline
 * with no events there is no gap, and the token becomes the `backToken`. A synced event that answers an echo replaces it,
 * where the server's order puts it; one already held is not added again, but
 * still drops the echo it answers.
 */
export function appendSync(timeline: MatrixTimeline, batch: SyncTimeline): MatrixTimeline {
  const token = batch.prevBatch ?? null;
  const empty = timeline.events.length === 0;
  const skipped = batch.limited && !empty && token !== null;
  const start: MatrixTimeline = {
    ...timeline,
    gapBefore: skipped ? token : timeline.gapBefore,
    gapAnchor: skipped ? (batch.events[0]?.event_id ?? null) : timeline.gapAnchor,
    backToken: empty && token !== null ? token : timeline.backToken,
  };
  return capTimeline(batch.events.reduce(append, start), token);
}

/**
 * Adds a page of older events from `/messages` (`dir=b`, so `chunk` runs newest
 * first) before the oldest one held. It stops at the first event already held:
 * the rest is known. `end` becomes the `backToken`, null when the room starts
 * there. Pages that would pass the cap are cut to fit, keeping the newest. An
 * added event drops the echo it answers and keeps its own place.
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
  return older.reduce(confirmLocalEcho, {
    ...timeline,
    events: [...older.map((event) => event.event_id), ...timeline.events],
    byId,
    backToken: older.length < fresh.length ? timeline.backToken : end,
  });
}

/** Where the events of the gap go: before its anchor, else after the last synced event, above the echoes. */
function gapIndex(timeline: MatrixTimeline): number {
  const at = timeline.gapAnchor === null ? -1 : timeline.events.indexOf(timeline.gapAnchor);
  return at < 0 ? syncedEnd(timeline.events, timeline.byId) : at;
}

/**
 * Adds a page of the gap (`/messages` from `gapBefore`, `dir=b`, so `chunk`
 * runs newest first) where {@link gapIndex} says. It stops at the
 * first event already held: the gap is closed there. The gap stays open, with
 * `end` as its token, only while the page was whole, had events, met nothing
 * known and has an `end`; a page cut to fit the cap closes it too. An added
 * event drops the echo it answers and keeps its own place.
 */
export function fillGap(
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
  const at = gapIndex(timeline);
  const oldest = older[0];
  const open = oldest !== undefined && known < 0 && end !== null && older.length === fresh.length;
  return older.reduce(confirmLocalEcho, {
    ...timeline,
    events: [
      ...timeline.events.slice(0, at),
      ...older.map((event) => event.event_id),
      ...timeline.events.slice(at),
    ],
    byId,
    gapBefore: open ? end : null,
    gapAnchor: open ? oldest.event_id : null,
  });
}
