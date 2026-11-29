/**
 * `POST /_matrix/client/v3/join/{roomIdOrAlias}` (client-server API
 * `joining.yaml`): join a room by id or alias.
 */
import { joinPath } from './path';
import { type MatrixSession, matrixRequest } from './request';
import { RoomIdSchema } from './shared';
import type { Result } from '../../lib/result';
import type { ApiError } from '../errors';

/** What to ask {@link joinRoom} for. */
export type JoinOptions = {
  /** A room id (`!abc:example.org`) or an alias (`#room:example.org`). */
  readonly roomIdOrAlias: string;
  /** Servers to try joining through; one of them must be in the room. */
  readonly via?: readonly string[];
  /** Why, shown to the room in the join event. */
  readonly reason?: string;
};

/** The path of the join call; `via` repeats as `via=a&via=b`. */
function joinTarget(options: JoinOptions): string {
  const query = new URLSearchParams((options.via ?? []).map((server) => ['via', server]));
  const search = query.toString();
  return `${joinPath('v3', 'join', options.roomIdOrAlias)}${search === '' ? '' : `?${search}`}`;
}

/** Joins the room and returns its id (the one an alias resolved to). */
export async function joinRoom(
  session: MatrixSession,
  options: JoinOptions,
  signal?: AbortSignal,
): Promise<Result<string, ApiError>> {
  return await matrixRequest(session, {
    method: 'POST',
    path: joinTarget(options),
    body: { reason: options.reason },
    schema: RoomIdSchema,
    signal,
  });
}
