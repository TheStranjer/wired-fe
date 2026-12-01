/**
 * The direct-message room with a Matrix user, found or made (WFE-374, WFE-400):
 * the part of `/query` and `/verify` that does not open a window. A room
 * counts when the account's `m.direct` lists it for the user and `/sync` has it
 * joined. Otherwise an encrypted, invite-only room is created with the user
 * invited and recorded in `m.direct` (the content read, the room added, the
 * whole content written back so other users' entries stay).
 */

import { fail } from './outcome';
import type { CommandContext, CommandOutcome } from './types';
import { type ApiError, describeApiError } from '../api/errors';
import { getAccountData, setAccountData } from '../api/matrix/accountData';
import { createRoom } from '../api/matrix/createRoom';
import type { BoundMatrixSession } from '../api/matrix/request';
import { t } from '../i18n/translate';
import { directRoomsWith, withDirectRoom } from '../state/matrixDirect';

/** The account asking, the user to talk to, and how to reach the homeserver. */
export type MatrixQuery = {
  readonly accountKey: string;
  readonly userId: string;
  readonly me: string;
  readonly session: BoundMatrixSession;
};

/** The state event that makes a new room end-to-end encrypted. */
export const ENCRYPTION = {
  type: 'm.room.encryption',
  state_key: '',
  content: { algorithm: 'm.megolm.v1.aes-sha2' },
} as const;

/** The line for a failed call: an unknown user gets its own, anything else is worded as the status window does. */
function describeFailure(error: ApiError, user: string): string {
  return error.kind === 'matrix' && error.error.type === 'not-found'
    ? t('commands.query.matrix_unknown_user', { user })
    : describeApiError(error);
}

/** Create the room, add it to {@link direct} and write that back; the new room's id or the line that says why not. */
async function create(
  query: MatrixQuery,
  direct: Readonly<Record<string, unknown>>,
): Promise<{ readonly roomId: string } | { readonly line: string }> {
  const { session, userId, me } = query;
  const made = await createRoom(session, {
    preset: 'trusted_private_chat',
    isDirect: true,
    invite: [userId],
    initialState: [ENCRYPTION],
  });
  if (!made.ok) {
    return { line: describeFailure(made.error, userId) };
  }
  const content = withDirectRoom(direct, userId, made.value);
  const saved = await setAccountData(session, { userId: me, type: 'm.direct', content });
  return saved.ok ? { roomId: made.value } : { line: describeApiError(saved.error) };
}

/** The direct-message room with the user of {@link query}, made first when the account has none; or the line that says why not. */
export async function findOrCreateDirect(
  query: MatrixQuery,
  context: CommandContext,
): Promise<{ readonly roomId: string } | { readonly line: string }> {
  const read = await getAccountData(query.session, { userId: query.me, type: 'm.direct' });
  if (!read.ok && !(read.error.kind === 'matrix' && read.error.error.type === 'not-found')) {
    return { line: describeApiError(read.error) };
  }
  const direct = read.ok ? read.value : {};
  const joined = context.state.matrix.get(query.accountKey)?.rooms;
  const existing = directRoomsWith(direct, query.userId).find((id) => joined?.has(id) === true);
  return existing === undefined ? await create(query, direct) : { roomId: existing };
}

/** {@link found} as an outcome that opens the room with {@link open}, or fails with its line. */
export function openFound(
  found: { readonly roomId: string } | { readonly line: string },
  open: (roomId: string) => CommandOutcome,
): CommandOutcome {
  return 'line' in found ? fail(found.line) : open(found.roomId);
}
