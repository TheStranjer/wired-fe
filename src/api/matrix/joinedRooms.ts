/**
 * `GET /_matrix/client/v3/joined_rooms` (client-server API
 * `list_joined_rooms.yaml`): the ids of the rooms the account is in.
 */
import * as v from 'valibot';

import { type MatrixSession, matrixRequest } from './request';
import type { Result } from '../../lib/result';
import type { ApiError } from '../errors';

/** The wire answer, mapped onto the list of room ids. */
const JoinedRoomsSchema: v.GenericSchema<unknown, readonly string[]> = v.pipe(
  v.object({ joined_rooms: v.array(v.string()) }),
  v.transform((body) => body.joined_rooms),
);

/** Lists the ids of the rooms the account has joined. */
export async function getJoinedRooms(
  session: MatrixSession,
  signal?: AbortSignal,
): Promise<Result<readonly string[], ApiError>> {
  return await matrixRequest(session, {
    method: 'GET',
    path: '/v3/joined_rooms',
    schema: JoinedRoomsSchema,
    signal,
  });
}
