/**
 * `PUT /v3/sendToDevice/{eventType}/{txnId}` (client-server API `to_device.yaml`):
 * sends to-device messages, such as the room-key shares of Megolm. The body is
 * the crypto machine's JSON text, sent unchanged.
 */
import { type RawResponse, matrixRawRequest } from './raw';
import type { MatrixSession } from './request';
import type { Result } from '../../lib/result';
import type { ApiError } from '../errors';

/** One to-device send. */
export type ToDeviceSend = {
  /** The event type of the messages, e.g. `m.room.encrypted`. */
  readonly eventType: string;
  /** The transaction id that makes a retry idempotent. */
  readonly txnId: string;
  /** The JSON text of `{ messages: ... }`. */
  readonly body: string;
};

/** Sends {@link send}'s messages to devices. */
export async function sendToDevice(
  session: MatrixSession,
  send: ToDeviceSend,
  signal?: AbortSignal,
): Promise<Result<RawResponse, ApiError>> {
  const type = encodeURIComponent(send.eventType);
  const txn = encodeURIComponent(send.txnId);
  return await matrixRawRequest(session, {
    method: 'PUT',
    path: `/v3/sendToDevice/${type}/${txn}`,
    body: send.body,
    signal,
  });
}
