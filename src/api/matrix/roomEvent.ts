/**
 * `GET /_matrix/client/v3/rooms/{roomId}/event/{eventId}` (client-server API
 * `rooms.yaml`): one event by id.
 */
import { type ClientEvent, ClientEventSchema } from './event';
import { joinPath } from './path';
import { type MatrixSession, matrixRequest } from './request';
import type { Result } from '../../lib/result';
import type { ApiError } from '../errors';

/** Fetches one event; a missing or unreadable one is the `M_NOT_FOUND` error. */
export async function getRoomEvent(
  session: MatrixSession,
  ids: { readonly roomId: string; readonly eventId: string },
  signal?: AbortSignal,
): Promise<Result<ClientEvent, ApiError>> {
  return await matrixRequest(session, {
    method: 'GET',
    path: joinPath('v3', 'rooms', ids.roomId, 'event', ids.eventId),
    schema: ClientEventSchema,
    signal,
  });
}
