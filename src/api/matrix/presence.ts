/**
 * `PUT /_matrix/client/v3/presence/{userId}/status` (client-server API
 * `presence.yaml`): sets the user's own presence and, when given, the status
 * message other users see. The sync loop sets presence too (`set_presence` of
 * `/sync`); this call is for the reader's own `/away` and `/back`.
 */
import { joinPath } from './path';
import { type MatrixCaller, matrixRequest } from './request';
import { AckSchema } from './shared';
import type { Result } from '../../lib/result';
import type { ApiError } from '../errors';

/** The presence states a user can be in. */
export type PresenceState = 'online' | 'unavailable' | 'offline';

/** What to set: whose presence, which state, and the optional status message. */
export type PresenceUpdate = {
  /** The user whose presence changes; the homeserver refuses any user but the caller. */
  readonly userId: string;
  readonly presence: PresenceState;
  /** The status message to show beside the presence; left out, the server keeps the old one. */
  readonly statusMsg?: string;
};

/** Sets the presence of {@link update}'s user. */
export async function setPresenceStatus(
  session: MatrixCaller,
  update: PresenceUpdate,
  signal?: AbortSignal,
): Promise<Result<undefined, ApiError>> {
  return await matrixRequest(session, {
    method: 'PUT',
    path: joinPath('v3', 'presence', update.userId, 'status'),
    body: {
      presence: update.presence,
      ...(update.statusMsg === undefined ? {} : { status_msg: update.statusMsg }),
    },
    schema: AckSchema,
    signal,
  });
}
