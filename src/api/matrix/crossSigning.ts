/**
 * The cross-signing endpoints (client-server API `cross_signing.yaml`):
 * `POST /v3/keys/device_signing/upload` and `/v3/keys/signatures/upload`.
 * Bodies go out unchanged. The device-signing upload is user-interactive: a 401
 * with `flows` and `session` is the typed `uiaRequired` outcome, not an error.
 */
import { type RawResponse, matrixRawRequest } from './raw';
import type { MatrixSession } from './request';
import { type UiaOutcome, matrixRawUiaRequest } from './uia';
import type { Result } from '../../lib/result';
import type { ApiError } from '../errors';

/**
 * Uploads the master, self-signing and user-signing keys; `body` is the
 * machine's JSON text, with an `auth` block once the server asked for one.
 */
export async function uploadDeviceSigning(
  session: MatrixSession,
  body: string,
  signal?: AbortSignal,
): Promise<Result<UiaOutcome, ApiError>> {
  return await matrixRawUiaRequest(session, {
    method: 'POST',
    path: '/v3/keys/device_signing/upload',
    body,
    signal,
  });
}

/** Uploads signatures of other keys; `body` is the machine's JSON text. */
export async function uploadSignatures(
  session: MatrixSession,
  body: string,
  signal?: AbortSignal,
): Promise<Result<RawResponse, ApiError>> {
  return await matrixRawRequest(session, {
    method: 'POST',
    path: '/v3/keys/signatures/upload',
    body,
    signal,
  });
}
