/**
 * `PUT /_matrix/client/v3/rooms/{roomId}/typing/{userId}` (client-server API
 * `typing.yaml`): tells a room whether the user is typing. `typing: true`
 * carries the milliseconds the homeserver should keep showing it; sending
 * `typing: false` stops it at once.
 */
import { joinPath } from './path';
import { type MatrixCaller, matrixRequest } from './request';
import { AckSchema } from './shared';
import type { Result } from '../../lib/result';
import type { ApiError } from '../errors';

/** How long the homeserver shows the user as typing after a `typing: true`, in milliseconds. */
const TYPING_TIMEOUT_MS = 30_000;

/** Whose typing, in which room, and whether it starts or stops. */
export type TypingUpdate = {
  readonly roomId: string;
  /** The user who types; the homeserver refuses any user but the caller. */
  readonly userId: string;
  readonly typing: boolean;
};

/** Sets whether {@link update}'s user is typing in its room. */
export async function setTyping(
  session: MatrixCaller,
  update: TypingUpdate,
  signal?: AbortSignal,
): Promise<Result<undefined, ApiError>> {
  return await matrixRequest(session, {
    method: 'PUT',
    path: joinPath('v3', 'rooms', update.roomId, 'typing', update.userId),
    body: update.typing ? { typing: true, timeout: TYPING_TIMEOUT_MS } : { typing: false },
    schema: AckSchema,
    signal,
  });
}
