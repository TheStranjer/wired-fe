/**
 * The account a command acts on when `/as <account>` runs it (decision 6):
 * the same words ./targets reads, answered as that account's instance knows
 * the account, with that account's session.
 */

import { resolveAccountTarget, type AccountTarget } from './targets';
import type { CommandContext } from './types';
import { splitFirstWord } from './words';
import type { StoredAccount } from '../accounts/accountStore';
import { fullHandle } from '../accounts/handle';
import { findAccountByHandle } from '../api/endpoints/accountRead';
import { describeApiError } from '../api/errors';
import { t } from '../i18n/translate';
import { type Result, err, ok } from '../lib/result';

/** The handle {@link args} names and the text after it; a label or the selection stands for its author. */
async function handleOf(
  args: string,
  context: CommandContext,
): Promise<Result<{ readonly handle: string; readonly rest: string }, string>> {
  const [word, rest] = splitFirstWord(args);
  if (word.includes('@')) {
    return ok({ handle: word, rest });
  }
  const shown = await resolveAccountTarget(args, context, 'read');
  if (!shown.ok) {
    return shown;
  }
  const { account, session } = shown.value;
  return ok({ handle: fullHandle(account, session.origin), rest: shown.value.rest });
}

/**
 * {@link resolveAccountTarget}, or with {@link as} the same account looked up
 * on that account's instance and acted on through it.
 */
export async function accountTargetAs(
  args: string,
  context: CommandContext,
  as: StoredAccount | null,
): Promise<Result<AccountTarget, string>> {
  if (as === null) {
    return await resolveAccountTarget(args, context);
  }
  const named = await handleOf(args, context);
  if (!named.ok) {
    return named;
  }
  const { handle, rest } = named.value;
  const session = { origin: as.origin, token: as.token };
  const found = await findAccountByHandle(session, handle);
  if (!found.ok) {
    const error = describeApiError(found.error);
    return err(t('commands.no_account_lookup', { handle, error }));
  }
  return ok({ account: found.value, rest, accountKey: as.key, session });
}
