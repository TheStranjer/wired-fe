/**
 * Sending a text message into a Matrix room (WFE-371, docs/MATRIX.md). The
 * message shows at once as a pending local echo (`matrixEcho`), then
 * `PUT .../send/m.room.message/{txnId}` sends it, and the echo stays until
 * `/sync` brings the server's copy back, which names the same transaction id
 * and replaces it. A failure marks the echo failed; {@link retryText} sends it
 * again under the same transaction id, so the server never posts it twice. A
 * rate limit (`M_LIMIT_EXCEEDED`) waits what the server asks and retries once
 * by itself. Text with Markdown also goes as `org.matrix.custom.html`, and a
 * message may answer or edit another one (./sendContent, WFE-385). In an
 * encrypted room the echo shows the plain message, the room key is shared and
 * the content encrypted (./crypto/roomEncrypt, WFE-391), and `m.room.encrypted`
 * goes out under the same transaction id; nothing goes in plaintext. Every
 * function resolves to the error to show, or null.
 */
import { type MessageText, messageContent } from './sendContent';
import { type SendContext, type Target, deliver, depsOf, echo } from './sendDelivery';
import { type MatrixSession, matrixSessionFor } from './session';
import { newTxnId } from '../api/matrix/txnId';
import { t } from '../i18n/translate';
import { type Result, err, ok } from '../lib/result';
import type { MatrixRelation } from '../state/draft';
import { isEncrypted } from '../state/matrixRoomInfo';
import type { MatrixRoom } from '../state/matrixSyncRoom';
import type { TimelineEntry } from '../state/matrixTimelineTypes';

/**
 * The message to send: its text, whether it is a plain message or an action
 * (`/me`), and the message it answers or edits, when it does.
 */
type TextRequest = Target &
  MessageText & {
    readonly relation?: MatrixRelation;
  };

/**
 * The session of the account and the room, or why a message cannot go there:
 * not loaded, no session, or encrypted when {@link allowEncrypted} is false
 * (attachments do not go to encrypted rooms yet).
 */
export function checked(
  context: SendContext,
  target: Target,
  allowEncrypted = false,
): Result<{ session: MatrixSession; room: MatrixRoom }, string> {
  const room = context.state.matrix.get(target.accountKey)?.rooms.get(target.roomId);
  if (room === undefined) {
    return err(t('matrix.send_room_unknown'));
  }
  if (!allowEncrypted && isEncrypted(room.state)) {
    return err(t('matrix.send_encryption_not_ready'));
  }
  const deps = depsOf(context);
  const session = matrixSessionFor(deps, target.accountKey);
  return session === null ? err(t('state.not_logged_in')) : ok({ session, room });
}

/**
 * Sends {@link request} as a new message: a local echo at once, then the
 * `PUT`. An edit has no echo: the line changes when `/sync` brings the edit
 * back. Resolves to the error to show, or null when the homeserver took it.
 */
export async function sendText(context: SendContext, request: TextRequest): Promise<string | null> {
  const found = checked(context, request, true);
  if (!found.ok) {
    return found.error;
  }
  const { text, msgtype, relation, ...target } = request;
  const delivery = {
    ...target,
    session: found.value.session,
    txnId: newTxnId(),
    content: messageContent({ text, msgtype }, relation),
    encrypted: isEncrypted(found.value.room.state),
  };
  if (relation?.kind !== 'edit') {
    echo(context, delivery);
  }
  return await deliver(context, delivery);
}

/** The echo of transaction {@link txnId} in {@link room} when sending it failed; null when there is none. */
export function failedEntry(room: MatrixRoom, txnId: string): TimelineEntry | null {
  const { timeline } = room;
  const echoId = timeline.pendingByTxn.get(txnId);
  const entry = echoId === undefined ? undefined : timeline.byId.get(echoId);
  return entry?.state === 'failed' ? entry : null;
}

/**
 * Sends the failed message of transaction {@link txnId} again, under that same
 * transaction id, so a copy the server already took is not posted twice. The
 * echo is pending again meanwhile.
 */
export async function retryText(
  context: SendContext,
  target: Target & { readonly txnId: string },
): Promise<string | null> {
  const found = checked(context, target, true);
  if (!found.ok) {
    return found.error;
  }
  const entry = failedEntry(found.value.room, target.txnId);
  if (entry === null) {
    return t('matrix.send_retry_unknown');
  }
  const { session, room } = found.value;
  const delivery = {
    ...target,
    session,
    content: entry.event.content,
    encrypted: isEncrypted(room.state),
  };
  echo(context, delivery);
  return await deliver(context, delivery);
}
