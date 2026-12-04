/**
 * Local echo: an event the user sends shows at once as a pending entry, then
 * the server's copy replaces it, or sending fails and the echo stays, marked,
 * for a retry. The copy is known by its `unsigned.transaction_id` (the txn id
 * the client sent) or by the event id the `PUT` answered with, since a copy can
 * come without the former. Echoes, pending or failed, stay below every synced
 * event, in their own order: only the server's copy has a place in the
 * server's order.
 */
import {
  capTimeline,
  insertSynced,
  localEchoId,
  type MatrixTimeline,
  sentEntry,
  type TimelineEntry,
  type TimelineEvent,
  withEntry,
} from './matrixTimelineTypes';

/** An echo has no event id yet: the server hands that out. */
export type LocalEvent = Omit<TimelineEvent, 'event_id'>;

/** An echo waiting for its server copy: its transaction id and its id in `byId`. */
type Echo = { readonly txnId: string; readonly echoId: string };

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

/** `timeline` without the echo {@link echo}, in `events`, `byId`, `pendingByTxn` and `sentEvents`. */
function dropEcho(timeline: MatrixTimeline, echo: Echo): MatrixTimeline {
  const byId = new Map(timeline.byId);
  byId.delete(echo.echoId);
  const pendingByTxn = new Map(timeline.pendingByTxn);
  pendingByTxn.delete(echo.txnId);
  const sentEvents = new Map([...timeline.sentEvents].filter(([, txn]) => txn !== echo.txnId));
  const events = timeline.events.filter((id) => id !== echo.echoId);
  return { ...timeline, events, byId, pendingByTxn, sentEvents };
}

/**
 * The echo `event` is the server's copy of: the one its
 * `unsigned.transaction_id` names, else the one whose `PUT` answered with its
 * event id; null when it answers none.
 */
function answeredEcho(timeline: MatrixTimeline, event: TimelineEvent): Echo | null {
  const own = event.unsigned?.transaction_id;
  const txnId =
    own !== undefined && timeline.pendingByTxn.has(own)
      ? own
      : timeline.sentEvents.get(event.event_id);
  const echoId = timeline.pendingByTxn.get(txnId ?? '');
  return txnId === undefined || echoId === undefined ? null : { txnId, echoId };
}

/**
 * Removes the echo `event` answers (by `unsigned.transaction_id` or by the
 * event id its send was given) and adds the server's copy after the newest
 * synced event, above the echoes still waiting (or only removes the echo when
 * the timeline holds the server's copy already). Any other event leaves the
 * timeline as it was.
 */
export function confirmLocalEcho(timeline: MatrixTimeline, event: TimelineEvent): MatrixTimeline {
  const echo = answeredEcho(timeline, event);
  if (echo === null) {
    return timeline;
  }
  const rest = dropEcho(timeline, echo);
  if (rest.byId.has(event.event_id)) {
    return rest;
  }
  const byId = new Map(rest.byId).set(event.event_id, sentEntry(event));
  return { ...rest, events: insertSynced(rest.events, byId, event.event_id), byId };
}

/**
 * Records that the homeserver took the echo of `txnId` as `eventId`. When the
 * timeline holds that event already (its copy came first), the echo goes at
 * once; otherwise it stays pending where it is until the copy comes. A txn id
 * with no echo leaves the timeline as it was.
 */
export function markEchoSent(
  timeline: MatrixTimeline,
  txnId: string,
  eventId: string,
): MatrixTimeline {
  const echoId = timeline.pendingByTxn.get(txnId);
  if (echoId === undefined) {
    return timeline;
  }
  if (timeline.byId.has(eventId)) {
    return dropEcho(timeline, { txnId, echoId });
  }
  return { ...timeline, sentEvents: new Map(timeline.sentEvents).set(eventId, txnId) };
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
