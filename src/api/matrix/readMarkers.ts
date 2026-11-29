/**
 * `POST /_matrix/client/v3/rooms/{roomId}/read_markers` (client-server API
 * `read_markers.yaml`): moves the fully-read marker and the user's read
 * receipt to an event in one call. The receipt is public (`m.read`) or private
 * (`m.read.private`, which other users never see).
 */
import { joinPath } from './path';
import { type MatrixCaller, matrixRequest } from './request';
import { AckSchema } from './shared';
import type { Result } from '../../lib/result';
import type { ApiError } from '../errors';

/** The event the markers move to, in which room, and whether the receipt is private. */
export type ReadMarkers = {
  readonly roomId: string;
  /** The event `m.fully_read` and the receipt point at. */
  readonly eventId: string;
  /** Send `m.read.private` instead of `m.read`. */
  readonly privateReceipt: boolean;
};

/** Marks {@link markers}' event read and fully read. */
export async function sendReadMarkers(
  session: MatrixCaller,
  markers: ReadMarkers,
  signal?: AbortSignal,
): Promise<Result<undefined, ApiError>> {
  const receipt = markers.privateReceipt ? 'm.read.private' : 'm.read';
  return await matrixRequest(session, {
    method: 'POST',
    path: joinPath('v3', 'rooms', markers.roomId, 'read_markers'),
    body: { 'm.fully_read': markers.eventId, [receipt]: markers.eventId },
    schema: AckSchema,
    signal,
  });
}
