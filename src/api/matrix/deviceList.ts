/**
 * The device-management calls as typed answers (WFE-356, client-server API
 * `device_management.yaml`): `GET /v3/devices`, `GET /v3/devices/{deviceId}`
 * and `DELETE /v3/devices/{deviceId}`, for the account screen a Matrix client's
 * account-management link opens. The raw wrappers in ./devices serve the
 * crypto machine; these map the answer onto {@link MatrixDevice}. A session
 * that signed in through OAuth needs no user-interactive step to delete a
 * device, so a demand for one comes back as an ordinary error.
 */
import * as v from 'valibot';

import { joinPath } from './path';
import { type MatrixCaller, matrixRequest } from './request';
import { type Result, ok } from '../../lib/result';
import type { ApiError } from '../errors';

/** One device of the account. */
export type MatrixDevice = {
  readonly deviceId: string;
  readonly displayName: string | null;
  readonly lastSeenIp: string | null;
  /** When the device was last seen, in milliseconds since the epoch. */
  readonly lastSeenTs: number | null;
};

/** The wire shape of one device, mapped onto {@link MatrixDevice}. */
const DeviceSchema: v.GenericSchema<unknown, MatrixDevice> = v.pipe(
  v.object({
    device_id: v.string(),
    display_name: v.nullish(v.string()),
    last_seen_ip: v.nullish(v.string()),
    last_seen_ts: v.nullish(v.number()),
  }),
  v.transform((body) => ({
    deviceId: body.device_id,
    displayName: body.display_name ?? null,
    lastSeenIp: body.last_seen_ip ?? null,
    lastSeenTs: body.last_seen_ts ?? null,
  })),
);

/** The wire answer of the list, mapped onto the devices. */
const DevicesSchema: v.GenericSchema<unknown, readonly MatrixDevice[]> = v.pipe(
  v.object({ devices: v.array(DeviceSchema) }),
  v.transform((body) => body.devices),
);

/** Lists the account's devices. */
export async function fetchDevices(
  session: MatrixCaller,
  signal?: AbortSignal,
): Promise<Result<readonly MatrixDevice[], ApiError>> {
  return await matrixRequest(session, {
    method: 'GET',
    path: '/v3/devices',
    schema: DevicesSchema,
    signal,
  });
}

/** Fetches one device; one the account does not have is the `M_NOT_FOUND` error. */
export async function fetchDevice(
  session: MatrixCaller,
  deviceId: string,
  signal?: AbortSignal,
): Promise<Result<MatrixDevice, ApiError>> {
  return await matrixRequest(session, {
    method: 'GET',
    path: joinPath('v3', 'devices', deviceId),
    schema: DeviceSchema,
    signal,
  });
}

/** Signs the device out and forgets it. */
export async function removeDevice(
  session: MatrixCaller,
  deviceId: string,
  signal?: AbortSignal,
): Promise<Result<null, ApiError>> {
  const answer = await matrixRequest(session, {
    method: 'DELETE',
    path: joinPath('v3', 'devices', deviceId),
    schema: v.unknown(),
    signal,
  });
  return answer.ok ? ok(null) : answer;
}
