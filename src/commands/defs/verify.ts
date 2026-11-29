/**
 * `/verify [device | @user:server]` (WFE-400, decision 6, decision 20): ask
 * to verify by emoji. Without an argument it asks all the account's other
 * devices, a device id asks that one, and a Matrix user id asks that user in
 * their direct-message room, found or created the way `/query` does but left
 * unopened. Each opens the `verification` window of the new session, as the
 * command's placement says (a float unless settings say otherwise). The
 * command exists only for an account whose instance has the `matrix`
 * capability (`requires`, decision 5); it says in one line when the account's
 * machine is not open (another tab holds it, or it is still starting).
 */

import { t } from '../../i18n/translate';
import { parseMatrixUserId } from '../../lib/matrixUserId';
import type { VerifyRequest } from '../../lib/verifyStart';
import { matrixMediaSession, matrixUserId } from '../../state/roomWindow';
import { accountByKey, windowAccountKey } from '../../state/selectors';
import { verificationWindowOpen } from '../../state/verificationWindow';
import { activeWindow } from '../../windows/model';
import { findOrCreateDirect } from '../matrixDirectRoom';
import { placedRun } from '../openWindowRun';
import { NOT_LOGGED_IN, OK, fail } from '../outcome';
import type { CommandContext, CommandDefinition, CommandOutcome } from '../types';

/** The command's grammar: /help shows it, a bad argument echoes it. */
function usage(): string {
  return t('commands.defs.verify.usage');
}

/** The request for the user {@link userId} as {@link accountKey}: their direct room found or made, or the line that says why not. */
async function userRequest(
  userId: string,
  accountKey: string,
  context: CommandContext,
): Promise<VerifyRequest | string> {
  const session = matrixMediaSession(context.state, accountKey);
  const me = matrixUserId(context.state, accountKey);
  if (session === null || me === '') {
    return t('commands.query.matrix_unavailable');
  }
  const found = await findOrCreateDirect({ accountKey, userId, me, session }, context);
  return 'line' in found ? found.line : { kind: 'user', userId, roomId: found.roomId };
}

/** What {@link word} asks for as {@link accountKey}: the account's own devices when it names none or oneself, a user, or one device. */
async function requestOf(
  word: string,
  accountKey: string,
  context: CommandContext,
): Promise<VerifyRequest | string> {
  const user = parseMatrixUserId(word);
  if (user === null) {
    return { kind: 'own', deviceId: word === '' ? null : word };
  }
  if (user.id === matrixUserId(context.state, accountKey)) {
    return { kind: 'own', deviceId: null };
  }
  return await userRequest(user.id, accountKey, context);
}

/** The request {@link word} names as {@link accountKey}, or the line that says why there is none: a bad argument, a machine that is not open, or a user who cannot be reached. */
async function prepare(
  word: string,
  accountKey: string,
  context: CommandContext,
): Promise<VerifyRequest | string> {
  if (/\s/u.test(word)) {
    return t('commands.defs.verify.usage_error', { usage: usage() });
  }
  return context.verify.refusal(accountKey) ?? (await requestOf(word, accountKey, context));
}

/** Make the request {@link args} name as the active window's account and open its window. */
async function handle(args: string, context: CommandContext): Promise<CommandOutcome> {
  const { state } = context;
  const account = accountByKey(state, windowAccountKey(state, activeWindow(state.windows).id));
  if (account === null) {
    return NOT_LOGGED_IN;
  }
  const request = await prepare(args.trim(), account.key, context);
  if (typeof request === 'string') {
    return fail(request);
  }
  const started = await context.verify.start(account.key, request);
  if (!started.ok) {
    return fail(started.message);
  }
  context.dispatchWindows(verificationWindowOpen(account.key, started.sessionId, started.user));
  return OK;
}

/** The `/verify` definition. */
export const command: CommandDefinition = {
  name: 'verify',
  get usage(): string {
    return usage();
  },
  get summary(): string {
    return t('commands.defs.verify.summary');
  },
  requires: 'matrix',
  run: placedRun(handle),
};
