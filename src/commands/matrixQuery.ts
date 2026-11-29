/**
 * `/query @user:server` on a Matrix account (WFE-374, decision 6): open the
 * direct-message room with that user, creating it when there is none. A room
 * counts when the account's `m.direct` lists it for the user and `/sync` has
 * it joined. Otherwise an encrypted, invite-only room is created with the user
 * invited, recorded in `m.direct` (the content read, the room added, the whole
 * content written back so other users' entries stay), and opened as the
 * command's placement says. One translated line says what stopped it.
 */

import { OK, fail } from './outcome';
import type { CommandContext, CommandOutcome } from './types';
import { type ApiError, describeApiError } from '../api/errors';
import { getAccountData, setAccountData } from '../api/matrix/accountData';
import { createRoom } from '../api/matrix/createRoom';
import type { MatrixSession } from '../api/matrix/request';
import { t } from '../i18n/translate';
import { parseMatrixUserId } from '../lib/matrixUserId';
import { directRoomsWith, withDirectRoom } from '../state/matrixDirect';
import { matrixMediaSession, matrixUserId, roomOpen } from '../state/roomWindow';
import { capabilitiesFor } from '../state/selectors';

/** The account asking, the user to talk to, and how to reach the homeserver. */
type MatrixQuery = {
  readonly accountKey: string;
  readonly userId: string;
  readonly me: string;
  readonly session: MatrixSession;
};

/** The state event that makes a new room end-to-end encrypted. */
const ENCRYPTION = {
  type: 'm.room.encryption',
  state_key: '',
  content: { algorithm: 'm.megolm.v1.aes-sha2' },
} as const;

/** Open the window of {@link roomId} as the command's placement says. */
function show(context: CommandContext, query: MatrixQuery, roomId: string): CommandOutcome {
  context.dispatchWindows(roomOpen(query.accountKey, roomId));
  return OK;
}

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

/** Open the direct-message room with the user of {@link query}, making it first when the account has none. */
async function queryMatrix(query: MatrixQuery, context: CommandContext): Promise<CommandOutcome> {
  const read = await getAccountData(query.session, { userId: query.me, type: 'm.direct' });
  if (!read.ok && !(read.error.kind === 'matrix' && read.error.error.type === 'not-found')) {
    return fail(describeApiError(read.error));
  }
  const direct = read.ok ? read.value : {};
  const joined = context.state.matrix.get(query.accountKey)?.rooms;
  const existing = directRoomsWith(direct, query.userId).find((id) => joined?.has(id) === true);
  if (existing !== undefined) {
    return show(context, query, existing);
  }
  const made = await create(query, direct);
  return 'line' in made ? fail(made.line) : show(context, query, made.roomId);
}

/**
 * The Matrix path of `/query` for {@link word} as account {@link accountKey}:
 * null when the word is not a Matrix user id or the account has no `matrix`
 * capability, so the fediverse behaviour runs unchanged.
 */
export async function tryMatrixQuery(
  word: string,
  accountKey: string,
  context: CommandContext,
): Promise<CommandOutcome | null> {
  const user = parseMatrixUserId(word);
  if (user === null || capabilitiesFor(context.state, accountKey)?.matrix === undefined) {
    return null;
  }
  const session = matrixMediaSession(context.state, accountKey);
  const me = matrixUserId(context.state, accountKey);
  if (session === null || me === '') {
    return fail(t('commands.query.matrix_unavailable'));
  }
  return await queryMatrix({ accountKey, userId: user.id, me, session }, context);
}
