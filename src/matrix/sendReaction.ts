/**
 * Sending and taking back a Matrix reaction (WFE-386, WFE-411). In a room that
 * is not encrypted, or to take a reaction back (a redaction is never
 * encrypted), the call is {@link toggleReaction}. In an encrypted room the
 * `m.reaction` goes out as `m.room.encrypted`: the room key is shared and the
 * content encrypted as an `m.reaction` (./crypto/roomEncrypt) with its
 * `m.relates_to` also in the clear, and a machine another tab holds refuses
 * with the words of that. Resolves to the error to show, or null.
 */
import { ENCRYPTED_TYPE, encryptForRoom } from './crypto/roomEncrypt';
import { checked } from './send';
import { type DepsContext, depsOf } from './sendDelivery';
import { describeApiError } from '../api/errors';
import { type ReactionToggle, annotationContent, toggleReaction } from '../api/matrix/reactions';
import { sendEventText } from '../api/matrix/send';
import { newTxnId } from '../api/matrix/txnId';
import { isEncrypted } from '../state/matrixRoomInfo';

/** Sends the reaction {@link toggle} as {@link accountKey}, or takes back the reader's own; the error to show, or null. */
export async function toggleRoomReaction(
  context: DepsContext,
  accountKey: string,
  toggle: ReactionToggle,
): Promise<string | null> {
  const { roomId, eventId, key, ownReactionId } = toggle;
  const found = checked(context, { accountKey, roomId });
  if (!found.ok) {
    return found.error;
  }
  const { session, room } = found.value;
  if (ownReactionId !== null || !isEncrypted(room.state)) {
    const done = await toggleReaction(session, { roomId, eventId, key, ownReactionId });
    return done.ok ? null : describeApiError(done.error);
  }
  const content = annotationContent(eventId, key);
  const body = await encryptForRoom(depsOf(context), {
    accountKey,
    roomId,
    content,
    type: 'm.reaction',
  });
  if (!body.ok) {
    return body.error;
  }
  const sent = await sendEventText(session, {
    roomId,
    type: ENCRYPTED_TYPE,
    txnId: newTxnId(),
    body: body.value,
  });
  return sent.ok ? null : describeApiError(sent.error);
}
