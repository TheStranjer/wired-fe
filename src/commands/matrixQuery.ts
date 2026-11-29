/**
 * `/query @user:server` on a Matrix account (WFE-374, decision 6): open the
 * direct-message room with that user, creating it when there is none (the
 * finding and creating is ./matrixDirectRoom) and opening it as the command's
 * placement says. One translated line says what stopped it.
 */

import { findOrCreateDirect, openFound } from './matrixDirectRoom';
import { OK, fail } from './outcome';
import type { CommandContext, CommandOutcome } from './types';
import { t } from '../i18n/translate';
import { parseMatrixUserId } from '../lib/matrixUserId';
import { matrixMediaSession, matrixUserId, roomOpen } from '../state/roomWindow';
import { capabilitiesFor } from '../state/selectors';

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
  const found = await findOrCreateDirect({ accountKey, userId: user.id, me, session }, context);
  return openFound(found, (roomId) => {
    context.dispatchWindows(roomOpen(accountKey, roomId));
    return OK;
  });
}
