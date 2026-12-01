/**
 * `POST /_matrix/client/v3/rooms/{roomId}/upgrade` (client-server API
 * `room_upgrades.yaml`): replace a room with a new one of another version.
 * The old room gets an `m.room.tombstone` that names the replacement.
 */
import * as v from 'valibot';

import { joinPath } from './path';
import { type MatrixCaller, matrixRequest } from './request';
import type { Result } from '../../lib/result';
import type { ApiError } from '../errors';

/** The `{ replacement_room }` of an upgrade, mapped onto the new room's id. */
const ReplacementSchema: v.GenericSchema<unknown, string> = v.pipe(
  v.object({ replacement_room: v.string() }),
  v.transform((body) => body.replacement_room),
);

/** What to upgrade, and to which room version. */
export type UpgradeOptions = {
  readonly roomId: string;
  /** The room version the replacement has, such as `11`. */
  readonly newVersion: string;
};

/** Upgrades the room and returns the id of its replacement. */
export async function upgradeRoom(
  session: MatrixCaller,
  options: UpgradeOptions,
  signal?: AbortSignal,
): Promise<Result<string, ApiError>> {
  return await matrixRequest(session, {
    method: 'POST',
    path: joinPath('v3', 'rooms', options.roomId, 'upgrade'),
    body: { new_version: options.newVersion },
    schema: ReplacementSchema,
    signal,
  });
}
