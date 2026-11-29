/**
 * Sending a text message into a Matrix room (WFE-371, docs/MATRIX.md). The
 * message shows at once as a pending local echo (`matrixEcho`), then
 * `PUT .../send/m.room.message/{txnId}` sends it, and the echo stays until
 * `/sync` brings the server's copy back, which names the same transaction id
 * and replaces it. A failure marks the echo failed; {@link retryText} sends it
 * again under the same transaction id, so the server never posts it twice. A
 * rate limit (`M_LIMIT_EXCEEDED`) waits what the server asks and retries once
 * by itself. Text with Markdown also goes as `org.matrix.custom.html`. An
 * encrypted room is refused: nothing goes in plaintext until the encrypted
 * path exists. Every function resolves to the error to show, or null.
 */
import { type MatrixSession, matrixSessionFor } from './session';
import { type ApiError, describeApiError } from '../api/errors';
import { sendEvent } from '../api/matrix/send';
import { newTxnId } from '../api/matrix/txnId';
import { t } from '../i18n/translate';
import { markdownToHtml } from '../lib/matrixMarkdown';
import { type Result, err, ok } from '../lib/result';
import { isEncrypted } from '../state/matrixRoomInfo';
import type { MatrixRoom } from '../state/matrixSyncRoom';
import type { TimelineEntry } from '../state/matrixTimelineTypes';
import type { PostContext } from '../state/windowKind';

/** The longest wait a rate limit makes the send take, in milliseconds. */
const MAX_WAIT_MS = 30_000;

/** How long to wait when the server limits the rate but does not say for how long. */
const DEFAULT_WAIT_MS = 1000;

/** What sending needs of the app: its state, its dispatch, the clock and the token refresh. */
export type SendContext = Pick<PostContext, 'state' | 'dispatch' | 'now' | 'refresh'>;

/** The room a message goes to. */
export type Target = { readonly accountKey: string; readonly roomId: string };

/** The message to send: its text, and whether it is a plain message or an action (`/me`). */
type TextRequest = Target & {
  readonly text: string;
  readonly msgtype: 'm.text' | 'm.emote';
};

/** What one send is made of once the room is checked. */
export type Delivery = Target & {
  readonly session: MatrixSession;
  readonly txnId: string;
  readonly content: Readonly<Record<string, unknown>>;
};

/** The `content` of a message: the text, and its HTML when the text holds Markdown. */
function messageContent(text: string, msgtype: TextRequest['msgtype']): Record<string, unknown> {
  const html = markdownToHtml(text);
  return {
    msgtype,
    body: text,
    ...(html === null ? {} : { format: 'org.matrix.custom.html', formatted_body: html }),
  };
}

/** The session of the account and the room, or why a message cannot go there: not loaded, encrypted, or no session. */
export function checked(
  context: SendContext,
  target: Target,
): Result<{ session: MatrixSession; room: MatrixRoom }, string> {
  const { state, dispatch } = context;
  const room = state.matrix.get(target.accountKey)?.rooms.get(target.roomId);
  if (room === undefined) {
    return err(t('matrix.send_room_unknown'));
  }
  if (isEncrypted(room.state)) {
    return err(t('matrix.send_encryption_not_ready'));
  }
  const deps = context.refresh ?? { refresher: null, dispatch, getState: () => state };
  const session = matrixSessionFor(deps, target.accountKey);
  return session === null ? err(t('state.not_logged_in')) : ok({ session, room });
}

/** How long to wait before sending again after {@link result}; null when it is not a rate limit. */
function limitWait(result: Result<string, ApiError>): number | null {
  if (result.ok || result.error.kind !== 'matrix' || result.error.error.type !== 'limit-exceeded') {
    return null;
  }
  return Math.min(result.error.error.retryAfterMs ?? DEFAULT_WAIT_MS, MAX_WAIT_MS);
}

/** Resolves after {@link ms} milliseconds. */
async function pause(ms: number): Promise<void> {
  await new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** One `PUT` of the message; the same transaction id every time. */
async function attempt(delivery: Delivery): Promise<Result<string, ApiError>> {
  const { session, roomId, txnId, content } = delivery;
  return await sendEvent(session, { roomId, type: 'm.room.message', txnId, content });
}

/** Marks the echo of {@link delivery}'s transaction failed for {@link reason}, and gives the reason back. */
export function markFailed(context: SendContext, delivery: Delivery, reason: string): string {
  const { accountKey, roomId, txnId } = delivery;
  context.dispatch({
    type: 'matrixEcho',
    accountKey,
    roomId,
    change: { kind: 'fail', txnId, reason },
  });
  return reason;
}

/** Sends {@link delivery}, once more after the wait of a rate limit; a failure marks its echo failed. */
export async function deliver(context: SendContext, delivery: Delivery): Promise<string | null> {
  let sent = await attempt(delivery);
  const wait = limitWait(sent);
  if (wait !== null) {
    await pause(wait);
    sent = await attempt(delivery);
  }
  return sent.ok ? null : markFailed(context, delivery, describeApiError(sent.error));
}

/** Shows {@link content} as a pending echo of {@link delivery}'s transaction, from the account. */
export function echo(context: SendContext, delivery: Delivery): void {
  const { accountKey, roomId, txnId, content, session } = delivery;
  const event = {
    type: 'm.room.message',
    sender: session.userId,
    origin_server_ts: context.now().getTime(),
    content,
  };
  context.dispatch({
    type: 'matrixEcho',
    accountKey,
    roomId,
    change: { kind: 'add', txnId, event },
  });
}

/**
 * Sends {@link request} as a new message: a local echo at once, then the
 * `PUT`. Resolves to the error to show, or null when the homeserver took it.
 */
export async function sendText(context: SendContext, request: TextRequest): Promise<string | null> {
  const found = checked(context, request);
  if (!found.ok) {
    return found.error;
  }
  const { text, msgtype, ...target } = request;
  const delivery = {
    ...target,
    session: found.value.session,
    txnId: newTxnId(),
    content: messageContent(text, msgtype),
  };
  echo(context, delivery);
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
  const found = checked(context, target);
  if (!found.ok) {
    return found.error;
  }
  const entry = failedEntry(found.value.room, target.txnId);
  if (entry === null) {
    return t('matrix.send_retry_unknown');
  }
  const delivery = { ...target, session: found.value.session, content: entry.event.content };
  echo(context, delivery);
  return await deliver(context, delivery);
}
