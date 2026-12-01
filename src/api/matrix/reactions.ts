/**
 * Matrix reactions on the wire (WFE-386, client-server API
 * `event_annotations`): a reaction is an `m.reaction` event whose
 * `m.relates_to` is `{ rel_type: "m.annotation", event_id, key }`, sent like
 * any event, and it is taken back by redacting that event. Either call gets a
 * fresh transaction id: a toggle is a new act each time.
 */
import type { MatrixCaller } from './request';
import { redactEvent, sendEvent } from './send';
import { newTxnId } from './txnId';
import type { Result } from '../../lib/result';
import type { ApiError } from '../errors';

/** The toggle of one reaction: {@link key} (an emoji) on the event {@link eventId} of {@link roomId}. */
export type ReactionToggle = {
  readonly roomId: string;
  readonly eventId: string;
  readonly key: string;
  /** The viewer's own `m.reaction` event for this key, or null when they have not reacted. */
  readonly ownReactionId: string | null;
};

/** The content of an `m.reaction` that puts {@link key} on the event {@link eventId}. */
export function annotationContent(eventId: string, key: string): Record<string, unknown> {
  return { 'm.relates_to': { rel_type: 'm.annotation', event_id: eventId, key } };
}

/**
 * Toggles the viewer's reaction: with no own reaction it sends `m.reaction`
 * and resolves to the new event's id; with one, it redacts that event and
 * resolves to the redaction's id.
 */
export async function toggleReaction(
  session: MatrixCaller,
  toggle: ReactionToggle,
): Promise<Result<string, ApiError>> {
  const { roomId, eventId, key, ownReactionId } = toggle;
  if (ownReactionId !== null) {
    return await redactEvent(session, { roomId, eventId: ownReactionId, txnId: newTxnId() });
  }
  const content = annotationContent(eventId, key);
  return await sendEvent(session, { roomId, type: 'm.reaction', txnId: newTxnId(), content });
}
