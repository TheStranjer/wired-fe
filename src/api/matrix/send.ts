/**
 * `PUT /_matrix/client/v3/rooms/{roomId}/send/{type}/{txnId}` (client-server
 * API `room_send.yaml`) and `.../redact/{eventId}/{txnId}` (`redaction.yaml`):
 * send an event, or redact one. Both answer with the new event's id.
 * {@link sendEventRaw} is the send of the crypto machine's `RoomMessageRequest`:
 * body text in, status and body text out, unchanged. {@link sendEventText}
 * sends the same kind of body through an account's session and answers like
 * {@link sendEvent}.
 */
import { joinPath } from './path';
import { type RawResponse, matrixRawRequest } from './raw';
import { type MatrixCaller, type MatrixSession, matrixRequest } from './request';
import { EventIdSchema } from './shared';
import type { Result } from '../../lib/result';
import type { ApiError } from '../errors';

/** The event to send; `txnId` (see `newTxnId`) makes a retry idempotent. */
export type SendOptions = {
  readonly roomId: string;
  readonly type: string;
  readonly txnId: string;
  readonly content: Readonly<Record<string, unknown>>;
  /** Keep the event sticky for this long, in milliseconds. */
  readonly stickyDurationMs?: number;
};

/** Sends a message-like event to a room and returns its event id. */
export async function sendEvent(
  session: MatrixCaller,
  options: SendOptions,
  signal?: AbortSignal,
): Promise<Result<string, ApiError>> {
  return await matrixRequest(session, {
    method: 'PUT',
    path: joinPath('v3', 'rooms', options.roomId, 'send', options.type, options.txnId),
    query: { sticky_duration_ms: options.stickyDurationMs },
    body: options.content,
    schema: EventIdSchema,
    signal,
  });
}

/** The event to redact; `txnId` works as for {@link SendOptions}. */
export type RedactOptions = {
  readonly roomId: string;
  readonly eventId: string;
  readonly txnId: string;
  readonly reason?: string;
};

/** Redacts an event and returns the id of the redaction event. */
export async function redactEvent(
  session: MatrixCaller,
  options: RedactOptions,
  signal?: AbortSignal,
): Promise<Result<string, ApiError>> {
  return await matrixRequest(session, {
    method: 'PUT',
    path: joinPath('v3', 'rooms', options.roomId, 'redact', options.eventId, options.txnId),
    body: { reason: options.reason },
    schema: EventIdSchema,
    signal,
  });
}

/** The `RoomMessageRequest` of the crypto machine: an event whose content is already JSON text. */
export type RawSendOptions = {
  readonly roomId: string;
  readonly type: string;
  readonly txnId: string;
  /** The JSON text of the event content, sent unchanged. */
  readonly body: string;
};

/**
 * Sends an event whose content is JSON text, unchanged, and returns the answer's
 * status and body text as is, for the crypto machine to read.
 */
export async function sendEventRaw(
  session: MatrixSession,
  options: RawSendOptions,
  signal?: AbortSignal,
): Promise<Result<RawResponse, ApiError>> {
  return await matrixRawRequest(session, {
    method: 'PUT',
    path: joinPath('v3', 'rooms', options.roomId, 'send', options.type, options.txnId),
    body: options.body,
    signal,
  });
}

/**
 * Sends an event whose content is JSON text, unchanged (the encrypted content
 * of a message), and returns its event id.
 */
export async function sendEventText(
  session: MatrixCaller,
  options: RawSendOptions,
  signal?: AbortSignal,
): Promise<Result<string, ApiError>> {
  return await matrixRequest(session, {
    method: 'PUT',
    path: joinPath('v3', 'rooms', options.roomId, 'send', options.type, options.txnId),
    rawBody: options.body,
    schema: EventIdSchema,
    signal,
  });
}
