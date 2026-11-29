/**
 * The device-key endpoints (client-server API `keys.yaml`): `POST /v3/keys/upload`,
 * `/v3/keys/query`, `/v3/keys/claim` and `GET /v3/keys/changes`. Request bodies
 * are the JSON text the crypto machine produced and go out unchanged; answers
 * come back as `{ status, body }` text.
 */
import { type RawResponse, matrixRawRequest } from './raw';
import type { MatrixSession } from './request';
import type { Result } from '../../lib/result';
import type { ApiError } from '../errors';

/** Uploads device keys and one-time keys; `body` is the machine's JSON text. */
export async function uploadKeys(
  session: MatrixSession,
  body: string,
  signal?: AbortSignal,
): Promise<Result<RawResponse, ApiError>> {
  return await matrixRawRequest(session, { method: 'POST', path: '/v3/keys/upload', body, signal });
}

/** Queries the device keys of users; `body` is the machine's JSON text. */
export async function queryKeys(
  session: MatrixSession,
  body: string,
  signal?: AbortSignal,
): Promise<Result<RawResponse, ApiError>> {
  return await matrixRawRequest(session, { method: 'POST', path: '/v3/keys/query', body, signal });
}

/** Claims one-time keys of devices; `body` is the machine's JSON text. */
export async function claimKeys(
  session: MatrixSession,
  body: string,
  signal?: AbortSignal,
): Promise<Result<RawResponse, ApiError>> {
  return await matrixRawRequest(session, { method: 'POST', path: '/v3/keys/claim', body, signal });
}

/** The sync tokens bounding a {@link getKeyChanges} call. */
export type KeyChangesRange = {
  /** The `next_batch` of an earlier sync. */
  readonly from: string;
  /** The `next_batch` of the later sync. */
  readonly to: string;
};

/** Lists the users whose device keys changed between two sync tokens. */
export async function getKeyChanges(
  session: MatrixSession,
  range: KeyChangesRange,
  signal?: AbortSignal,
): Promise<Result<RawResponse, ApiError>> {
  return await matrixRawRequest(session, {
    method: 'GET',
    path: '/v3/keys/changes',
    query: { from: range.from, to: range.to },
    signal,
  });
}
