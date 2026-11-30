/**
 * `POST /_matrix/client/v3/logout` (client-server API `logout.yaml`): ends the
 * session of the access token that sends it and deletes its device.
 */
import { type MatrixCaller, matrixRequest } from './request';
import { AckSchema } from './shared';
import type { Result } from '../../lib/result';
import type { ApiError } from '../errors';

/** Logs out the device {@link session}'s token belongs to. */
export async function logoutDevice(
  session: MatrixCaller,
  signal?: AbortSignal,
): Promise<Result<undefined, ApiError>> {
  return await matrixRequest(session, {
    method: 'POST',
    path: '/v3/logout',
    body: {},
    schema: AckSchema,
    signal,
  });
}
