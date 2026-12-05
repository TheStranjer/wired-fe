/**
 * Whose something a command is asked about (decision 6): what `/followers`,
 * `/following` and `/listens` share. No word means the command's own default
 * account; a handle or a post label resolves as `/whois` resolves them
 * (./targets). Run by `/as <account>`, the account reads: no word means that
 * account, and a handle, or the full handle of a label's author, is looked up
 * on its instance.
 */

import { OK, fail } from './outcome';
import { resolveAccountTarget } from './targets';
import type { CommandContext, CommandOutcome } from './types';
import type { StoredAccount } from '../accounts/accountStore';
import { fullHandle } from '../accounts/handle';
import { findAccountByHandle } from '../api/endpoints/accountRead';
import { describeApiError } from '../api/errors';
import { t } from '../i18n/translate';
import { type Result, err, ok } from '../lib/result';

/** The account asked about (its id and full handle, no leading `@`), and who reads it. */
export type AccountSubject = {
  readonly id: string;
  readonly handle: string;
  readonly accountKey: string | null;
};

/** What one invocation asks. */
export type SubjectRequest = {
  /** The argument text, trimmed. */
  readonly word: string;
  /** `/as`'s account, if any. */
  readonly as: StoredAccount | null;
  /** The command's usage line, for the refusal of extra words. */
  readonly usage: string;
  /** Who no word means when no `/as` names one. */
  readonly self: (context: CommandContext) => Result<AccountSubject, string>;
};

/** {@link account} itself, read by itself. */
export function ownSubject(account: StoredAccount): AccountSubject {
  return { id: account.accountId, handle: account.handle, accountKey: account.key };
}

/** The account a handle or label names, seen from the active window. */
async function named(
  request: SubjectRequest,
  context: CommandContext,
): Promise<Result<AccountSubject, string>> {
  const target = await resolveAccountTarget(request.word, context, 'read');
  if (!target.ok) {
    return target;
  }
  const { account, accountKey, session, rest } = target.value;
  if (rest !== '') {
    return err(t('commands.follow_list_usage', { usage: request.usage }));
  }
  return ok({ id: account.id, handle: fullHandle(account, session.origin), accountKey });
}

/** The account {@link request}'s word names on the instance of `/as`'s {@link account}. */
async function namedAs(
  request: SubjectRequest,
  account: StoredAccount,
  context: CommandContext,
): Promise<Result<AccountSubject, string>> {
  let handle = request.word;
  if (!handle.includes('@')) {
    const labelled = await named(request, context);
    if (!labelled.ok) {
      return labelled;
    }
    handle = labelled.value.handle;
  }
  const found = await findAccountByHandle(account, handle);
  if (!found.ok) {
    const error = describeApiError(found.error);
    return err(t('commands.no_account_lookup', { handle, error }));
  }
  const { id } = found.value;
  return ok({ id, handle: fullHandle(found.value, account.origin), accountKey: account.key });
}

/** The account {@link request} asks about. */
export async function accountSubject(
  request: SubjectRequest,
  context: CommandContext,
): Promise<Result<AccountSubject, string>> {
  const { word, as, self } = request;
  if (word === '') {
    return as === null ? self(context) : ok(ownSubject(as));
  }
  return as === null ? await named(request, context) : await namedAs(request, as, context);
}

/** Say why there is no subject, or hand it to {@link open}. */
export function withSubject(
  subject: Result<AccountSubject, string>,
  open: (found: AccountSubject) => void,
): CommandOutcome {
  if (!subject.ok) {
    return fail(subject.error);
  }
  open(subject.value);
  return OK;
}
