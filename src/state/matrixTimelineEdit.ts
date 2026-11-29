/**
 * Changes to an event the timeline already holds: it was redacted, or it was
 * encrypted and now has a clear form.
 */
import { type MatrixTimeline, type TimelineEvent, withEntry } from './matrixTimelineTypes';

/** The id of the event a redaction removes: `content.redacts` (room version 11), else the top-level `redacts`. */
function redactionTarget(redaction: TimelineEvent): string | undefined {
  const target = redaction.content['redacts'] ?? redaction.raw?.['redacts'];
  return typeof target === 'string' ? target : undefined;
}

/** What a redaction leaves of an event: who, what kind and when, and the redaction that did it, but no content. */
function stripped(event: TimelineEvent, redaction: TimelineEvent): TimelineEvent {
  const { event_id, type, sender, origin_server_ts, state_key } = event;
  const because = {
    event_id: redaction.event_id,
    type: redaction.type,
    sender: redaction.sender,
    origin_server_ts: redaction.origin_server_ts,
    content: redaction.content,
  };
  const kept = {
    event_id,
    type,
    sender,
    origin_server_ts,
    content: {},
    unsigned: { redacted_because: because },
  };
  return state_key === undefined ? kept : { ...kept, state_key };
}

/** Marks the event `redactionEvent` removes as redacted and drops its content; an event not held is left alone. */
export function applyRedaction(
  timeline: MatrixTimeline,
  redactionEvent: TimelineEvent,
): MatrixTimeline {
  const entry = timeline.byId.get(redactionTarget(redactionEvent) ?? '');
  if (entry === undefined) {
    return timeline;
  }
  return withEntry(timeline, {
    ...entry,
    event: stripped(entry.event, redactionEvent),
    redacted: true,
  });
}

/** Swaps the encrypted event `eventId` for its decrypted form, keeping its place and state; a redacted event stays redacted. */
export function replaceDecrypted(
  timeline: MatrixTimeline,
  eventId: string,
  clearEvent: TimelineEvent,
): MatrixTimeline {
  const entry = timeline.byId.get(eventId);
  if (entry === undefined || entry.redacted) {
    return timeline;
  }
  return withEntry(timeline, { ...entry, event: { ...clearEvent, event_id: eventId } });
}
