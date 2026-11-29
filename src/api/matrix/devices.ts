/**
 * The device-management endpoints (client-server API `device_management.yaml`):
 * `GET /v3/devices`, and `GET`/`PUT`/`DELETE /v3/devices/{deviceId}`. Bodies go
 * out unchanged and answers come back as `{ status, body }` text. Deleting a
 * device is user-interactive, so its 401 is the typed `uiaRequired` outcome.
 */
import { type RawResponse, matrixRawRequest } from './raw';
import type { MatrixSession } from './request';
import { type UiaOutcome, matrixRawUiaRequest } from './uia';
import type { Result } from '../../lib/result';
import type { ApiError } from '../errors';

/** A device's display-name update. */
export type DeviceUpdate = {
  readonly deviceId: string;
  /** The JSON text of `{ display_name }`. */
  readonly body: string;
};

/** A device deletion. */
export type DeviceDelete = {
  readonly deviceId: string;
  /** The JSON text carrying the `auth` block, once the server asked for one; the first try has none. */
  readonly body?: string;
};

/** The path of one device. */
function devicePath(deviceId: string): string {
  return `/v3/devices/${encodeURIComponent(deviceId)}`;
}

/** Lists the account's devices. */
export async function listDevices(
  session: MatrixSession,
  signal?: AbortSignal,
): Promise<Result<RawResponse, ApiError>> {
  return await matrixRawRequest(session, { method: 'GET', path: '/v3/devices', signal });
}

/** Fetches one device. */
export async function getDevice(
  session: MatrixSession,
  deviceId: string,
  signal?: AbortSignal,
): Promise<Result<RawResponse, ApiError>> {
  return await matrixRawRequest(session, { method: 'GET', path: devicePath(deviceId), signal });
}

/** Updates a device's display name. */
export async function updateDevice(
  session: MatrixSession,
  update: DeviceUpdate,
  signal?: AbortSignal,
): Promise<Result<RawResponse, ApiError>> {
  return await matrixRawRequest(session, {
    method: 'PUT',
    path: devicePath(update.deviceId),
    body: update.body,
    signal,
  });
}

/** Deletes a device; a first try without a body gets the `uiaRequired` outcome. */
export async function deleteDevice(
  session: MatrixSession,
  deletion: DeviceDelete,
  signal?: AbortSignal,
): Promise<Result<UiaOutcome, ApiError>> {
  return await matrixRawUiaRequest(session, {
    method: 'DELETE',
    path: devicePath(deletion.deviceId),
    ...(deletion.body === undefined ? {} : { body: deletion.body }),
    signal,
  });
}
