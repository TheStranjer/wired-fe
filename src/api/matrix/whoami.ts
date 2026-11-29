/**
 * `GET /_matrix/client/v3/account/whoami` (client-server API `whoami.yaml`):
 * who owns the access token, and on which device.
 */
import * as v from 'valibot';

import { type MatrixSession, matrixRequest } from './request';
import type { Result } from '../../lib/result';
import type { ApiError } from '../errors';

/** The token owner: the Matrix user id and, unless the token has no device (an appservice's), the device id. */
export type Whoami = {
  readonly userId: string;
  readonly deviceId: string | null;
};

/** The wire answer, mapped onto {@link Whoami}. */
const WhoamiSchema: v.GenericSchema<unknown, Whoami> = v.pipe(
  v.object({ user_id: v.string(), device_id: v.optional(v.string()) }),
  v.transform((body) => ({ userId: body.user_id, deviceId: body.device_id ?? null })),
);

/** Asks the homeserver who {@link session}'s token belongs to. */
export async function getWhoami(
  session: MatrixSession,
  signal?: AbortSignal,
): Promise<Result<Whoami, ApiError>> {
  return await matrixRequest(session, {
    method: 'GET',
    path: '/v3/account/whoami',
    schema: WhoamiSchema,
    signal,
  });
}
