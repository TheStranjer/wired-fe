/**
 * The room the Matrix moderation commands act on (WFE-373, decision 6): the
 * focused window must be a room window whose room `/sync` has delivered, of an
 * account with a Matrix identity and a homeserver. Anything else is refused
 * with one translated line, so the commands never guess a room.
 */

import type { CommandContext } from './types';
import type { BoundMatrixSession } from '../api/matrix/request';
import { t } from '../i18n/translate';
import { type Result, err, ok } from '../lib/result';
import type { MatrixRoom } from '../state/matrixSyncRoom';
import { matrixUserId, roomOf } from '../state/roomWindow';
import { activeWindow } from '../windows/model';

/** The room a command acts on, who acts, and how to reach the homeserver. */
export type RoomTarget = {
  readonly accountKey: string;
  readonly roomId: string;
  readonly room: MatrixRoom;
  /** The acting account's Matrix user id. */
  readonly userId: string;
  readonly session: BoundMatrixSession;
};

/** The room of the focused window, or why there is none. */
export function resolveRoomTarget(context: CommandContext): Result<RoomTarget, string> {
  const { state } = context;
  const win = activeWindow(state.windows);
  if (win.ref.kind !== 'room') {
    return err(t('commands.room.not_a_room'));
  }
  const room = roomOf(state, win);
  const { accountKey } = win.ref;
  const session = accountKey === null ? null : context.matrixSession(accountKey);
  const userId = matrixUserId(state, accountKey);
  if (accountKey === null || room === null || session === null || userId === '') {
    return err(t('commands.room.unavailable'));
  }
  return ok({ accountKey, roomId: room.state.roomId, room, userId, session });
}
