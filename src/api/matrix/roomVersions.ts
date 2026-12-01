/**
 * `GET /_matrix/client/v3/capabilities` (client-server API
 * `capabilities.yaml`), read for `m.room_versions`: the room version the
 * homeserver gives a new room unless asked for another.
 */
import * as v from 'valibot';

import { type MatrixCaller, matrixRequest } from './request';
import type { Result } from '../../lib/result';
import type { ApiError } from '../errors';

/** The wire answer, mapped onto the default room version. */
const DefaultVersionSchema: v.GenericSchema<unknown, string> = v.pipe(
  v.object({
    capabilities: v.object({ 'm.room_versions': v.object({ default: v.string() }) }),
  }),
  v.transform((body) => body.capabilities['m.room_versions'].default),
);

/** Asks the homeserver which room version it uses by default. */
export async function getDefaultRoomVersion(
  session: MatrixCaller,
  signal?: AbortSignal,
): Promise<Result<string, ApiError>> {
  return await matrixRequest(session, {
    method: 'GET',
    path: '/v3/capabilities',
    schema: DefaultVersionSchema,
    signal,
  });
}
