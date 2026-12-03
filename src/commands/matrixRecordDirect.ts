/**
 * Recording a room as a direct chat after accepting its invite (WFE-421): the
 * `m.direct` account data is read, the room added under the inviter and the
 * whole content written back, so other users' entries stay.
 */

import type { ApiError } from '../api/errors';
import { getAccountData, setAccountData } from '../api/matrix/accountData';
import type { BoundMatrixSession } from '../api/matrix/request';
import { type Result, ok } from '../lib/result';
import { directRoomsWith, withDirectRoom } from '../state/matrixDirect';

/** The room to record: the account's own user id, the other party's and the room's. */
export type DirectEntry = {
  readonly me: string;
  readonly userId: string;
  readonly roomId: string;
};

/**
 * Adds the room of {@link entry} to `m.direct`. An account with no `m.direct`
 * yet (404) starts an empty one; a room already listed writes nothing; any
 * other failed read writes nothing, so existing entries are never lost.
 */
export async function recordDirectRoom(
  session: BoundMatrixSession,
  entry: DirectEntry,
): Promise<Result<undefined, ApiError>> {
  const { me, userId, roomId } = entry;
  const key = { userId: me, type: 'm.direct' };
  const read = await getAccountData(session, key);
  if (!read.ok && !(read.error.kind === 'matrix' && read.error.error.type === 'not-found')) {
    return read;
  }
  const direct = read.ok ? read.value : {};
  if (directRoomsWith(direct, userId).includes(roomId)) {
    return ok(undefined);
  }
  return await setAccountData(session, { ...key, content: withDirectRoom(direct, userId, roomId) });
}
