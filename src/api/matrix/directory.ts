/**
 * `GET /_matrix/client/v3/directory/room/{alias}` (client-server API
 * `directory.yaml`): resolve a room alias to its room id.
 */
import * as v from 'valibot';

import { joinPath } from './path';
import { type MatrixSession, matrixRequest } from './request';
import type { Result } from '../../lib/result';
import type { ApiError } from '../errors';

/** What an alias points at: the room, and servers that are in it. */
export type ResolvedAlias = {
  readonly roomId: string;
  readonly servers: readonly string[];
};

/** The wire answer, mapped onto {@link ResolvedAlias}. */
const AliasSchema: v.GenericSchema<unknown, ResolvedAlias> = v.pipe(
  v.object({ room_id: v.string(), servers: v.array(v.string()) }),
  v.transform((body) => ({ roomId: body.room_id, servers: body.servers })),
);

/** Resolves an alias (`#room:example.org`); an unknown one is the `M_NOT_FOUND` error. */
export async function resolveAlias(
  session: MatrixSession,
  alias: string,
  signal?: AbortSignal,
): Promise<Result<ResolvedAlias, ApiError>> {
  return await matrixRequest(session, {
    method: 'GET',
    path: joinPath('v3', 'directory', 'room', alias),
    schema: AliasSchema,
    signal,
  });
}
