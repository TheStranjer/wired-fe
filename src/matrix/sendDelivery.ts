/**
 * Delivering one Matrix message (WFE-371, WFE-391): the local echo, the `PUT`
 * under a transaction id, one automatic retry after a rate limit, and for an
 * encrypted room the room key shared and the content encrypted first
 * (./crypto/roomEncrypt) so `m.room.encrypted` goes out in place of the
 * plaintext. Success records the event id the homeserver gave on the echo
 * (WFE-426); a failure marks the echo failed and resolves to its reason.
 */
import { ENCRYPTED_TYPE, encryptForRoom } from './crypto/roomEncrypt';
import type { MatrixSession } from './session';
import { type ApiError, describeApiError } from '../api/errors';
import { sendEvent, sendEventText } from '../api/matrix/send';
import { type Result, ok } from '../lib/result';
import type { RefreshDeps } from '../state/refreshSession';
import type { PostContext } from '../state/windowKind';

/** The longest wait a rate limit makes the send take, in milliseconds. */
const MAX_WAIT_MS = 30_000;

/** How long to wait when the server limits the rate but does not say for how long. */
const DEFAULT_WAIT_MS = 1000;

/** What sending needs of the app: its state, its dispatch, the clock and the token refresh. */
export type SendContext = Pick<PostContext, 'state' | 'dispatch' | 'now' | 'refresh'>;

/** What the token refresh and the live state need, without the clock: all a reaction or a session lookup uses. */
export type DepsContext = Pick<SendContext, 'state' | 'dispatch' | 'refresh'>;

/** The room a message goes to. */
export type Target = { readonly accountKey: string; readonly roomId: string };

/** What one send is made of once the room is checked. */
export type Delivery = Target & {
  readonly session: MatrixSession;
  readonly txnId: string;
  readonly content: Readonly<Record<string, unknown>>;
  /** True when the room is encrypted and the content goes out encrypted. */
  readonly encrypted?: boolean;
};

/** What refreshing a token and reading the live state take, from {@link context}. */
export function depsOf(context: DepsContext): RefreshDeps {
  const { state, dispatch } = context;
  return context.refresh ?? { refresher: null, dispatch, getState: () => state };
}

/** How long to wait before sending again after {@link result}; null when it is not a rate limit. */
function limitWait(result: Result<unknown, ApiError>): number | null {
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

/** One `PUT` of the message, or of {@link body}, its encrypted content; the same transaction id every time. */
async function attempt(delivery: Delivery, body: string | null): Promise<Result<string, ApiError>> {
  const { session, roomId, txnId, content } = delivery;
  return body === null
    ? await sendEvent(session, { roomId, type: 'm.room.message', txnId, content })
    : await sendEventText(session, { roomId, type: ENCRYPTED_TYPE, txnId, body });
}

/** The JSON text of the encrypted content of {@link delivery}; null for a room that is not encrypted. */
async function encryptedBody(
  context: SendContext,
  delivery: Delivery,
): Promise<Result<string | null, string>> {
  if (delivery.encrypted !== true) {
    return ok(null);
  }
  const { accountKey, roomId, content } = delivery;
  return await encryptForRoom(depsOf(context), { accountKey, roomId, content });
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

/**
 * Records that the homeserver took {@link delivery}'s transaction as
 * {@link eventId}, so a copy that comes without its txn id still confirms the echo.
 */
function markSent(context: SendContext, delivery: Delivery, eventId: string): null {
  const { accountKey, roomId, txnId } = delivery;
  context.dispatch({
    type: 'matrixEcho',
    accountKey,
    roomId,
    change: { kind: 'sent', txnId, eventId },
  });
  return null;
}

/**
 * Sends {@link delivery}, encrypted first when its room is, and once more after
 * the wait of a rate limit; success records the event id on its echo, a
 * failure marks its echo failed.
 */
export async function deliver(context: SendContext, delivery: Delivery): Promise<string | null> {
  const body = await encryptedBody(context, delivery);
  if (!body.ok) {
    return markFailed(context, delivery, body.error);
  }
  let sent = await attempt(delivery, body.value);
  const wait = limitWait(sent);
  if (wait !== null) {
    await pause(wait);
    sent = await attempt(delivery, body.value);
  }
  return sent.ok
    ? markSent(context, delivery, sent.value)
    : markFailed(context, delivery, describeApiError(sent.error));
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
