/**
 * `PUT /_matrix/client/v3/rooms/{roomId}/send/{type}/{txnId}` (client-server
 * API `room_send.yaml`) and `.../redact/{eventId}/{txnId}` (`redaction.yaml`):
 * send an event, or redact one. Both answer with the new event's id.
 */
import { joinPath } from './path';
import { type MatrixSession, matrixRequest } from './request';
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
  session: MatrixSession,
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
  session: MatrixSession,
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
