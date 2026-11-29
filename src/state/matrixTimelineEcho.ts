/**
 * Local echo: an event the user sends shows at once as a pending entry, then
 * the server's copy (its `unsigned.transaction_id` is the txn id the client
 * sent) takes its place, or sending fails and the echo stays, marked, for a
 * retry.
 */
import {
  capTimeline,
  localEchoId,
  type MatrixTimeline,
  sentEntry,
  type TimelineEntry,
  type TimelineEvent,
  withEntry,
} from './matrixTimelineTypes';

/** An echo has no event id yet: the server hands that out. */
export type LocalEvent = Omit<TimelineEvent, 'event_id'>;

/**
 * Shows `event` at once, pending under `txnId`. Adding a txn id again (a retry
 * of a failed send) makes the same entry pending again, where it was.
 */
export function addLocalEcho(
  timeline: MatrixTimeline,
  txnId: string,
  event: LocalEvent,
): MatrixTimeline {
  const id = localEchoId(txnId);
  const entry: TimelineEntry = {
    id,
    event: { ...event, event_id: id },
    state: 'pending',
    txnId,
    failure: null,
    redacted: false,
  };
  const added = withEntry(timeline, entry);
  const known = timeline.pendingByTxn.has(txnId);
  return capTimeline(
    {
      ...added,
      events: known ? timeline.events : [...timeline.events, id],
      pendingByTxn: new Map(timeline.pendingByTxn).set(txnId, id),
    },
    null,
  );
}

/**
 * Replaces the echo that `event.unsigned.transaction_id` names with the
 * server's copy, in the echo's place (or drops the echo when the timeline
 * holds the server's copy already). Any other event leaves the timeline as it
 * was.
 */
export function confirmLocalEcho(timeline: MatrixTimeline, event: TimelineEvent): MatrixTimeline {
  const txnId = event.unsigned?.transaction_id;
  const echoId = txnId === undefined ? undefined : timeline.pendingByTxn.get(txnId);
  if (txnId === undefined || echoId === undefined) {
    return timeline;
  }
  const byId = new Map(timeline.byId);
  byId.delete(echoId);
  const held = byId.has(event.event_id);
  if (!held) {
    byId.set(event.event_id, sentEntry(event));
  }
  const pendingByTxn = new Map(timeline.pendingByTxn);
  pendingByTxn.delete(txnId);
  const events = timeline.events.flatMap((id) => {
    if (id !== echoId) {
      return [id];
    }
    return held ? [] : [event.event_id];
  });
  return { ...timeline, events, byId, pendingByTxn };
}

/** Marks the echo of `txnId` as failed with `reason`; it stays in the timeline for a retry. */
export function failLocalEcho(
  timeline: MatrixTimeline,
  txnId: string,
  reason: string,
): MatrixTimeline {
  const entry = timeline.byId.get(timeline.pendingByTxn.get(txnId) ?? '');
  if (entry === undefined) {
    return timeline;
  }
  return withEntry(timeline, { ...entry, state: 'failed', failure: reason });
}
