/**
 * What `/followers` and `/following` share (decision 6, WFE-460): whose list
 * is asked for, and the window opened for it. No word means the window's own
 * account; a handle or a post label resolves as `/whois` resolves them
 * (./targets). `/as <account> /followers …` reads the list through that
 * account: no word means that account, and a handle, or the full handle of a
 * label's author, is looked up on its instance.
 */

import { placedRun } from './openWindowRun';
import { OK, fail } from './outcome';
import { parseInput } from './parseInput';
import { resolveAccountTarget } from './targets';
import type { CommandContext, CommandDefinition, CommandOutcome } from './types';
import type { StoredAccount } from '../accounts/accountStore';
import { fullHandle } from '../accounts/handle';
import { findAccountByHandle } from '../api/endpoints/accountRead';
import { describeApiError } from '../api/errors';
import { t } from '../i18n/translate';
import type { FollowList } from '../lib/followList';
import { type Result, err, ok } from '../lib/result';
import { type FollowSubject, followsWindowOpen } from '../state/followsWindow';
import { accountByKey, windowAccountKey } from '../state/selectors';
import { activeWindow } from '../windows/model';

/** Whose list to show, and the account that reads it. */
type Asked = FollowSubject & { readonly accountKey: string | null };

/** What one invocation asks: which list, the argument text, and `/as`'s account if any. */
type Invocation = {
  readonly which: FollowList;
  readonly word: string;
  readonly as: StoredAccount | null;
};

/** {@link account}'s own list, read by itself. */
function own(account: StoredAccount): Asked {
  return { id: account.accountId, handle: account.handle, accountKey: account.key };
}

/** The refusal of arguments that name no account. */
function usage(which: FollowList): string {
  return t('commands.follow_list_usage', { usage: t(`commands.defs.${which}.usage`) });
}

/** The account the window acts as, for a command given no word. */
function self(context: CommandContext): Result<Asked, string> {
  const { state } = context;
  const key = windowAccountKey(state, activeWindow(state.windows).id);
  const account = accountByKey(state, key);
  return account === null ? err(t('commands.not_logged_in')) : ok(own(account));
}

/** The account a handle or label names, seen from the active window. */
async function named(
  invocation: Invocation,
  context: CommandContext,
): Promise<Result<Asked, string>> {
  const target = await resolveAccountTarget(invocation.word, context, 'read');
  if (!target.ok) {
    return target;
  }
  const { account, accountKey, session, rest } = target.value;
  if (rest !== '') {
    return err(usage(invocation.which));
  }
  return ok({ id: account.id, handle: fullHandle(account, session.origin), accountKey });
}

/** The account {@link invocation}'s word names on the instance of `/as`'s {@link account}. */
async function namedAs(
  invocation: Invocation,
  account: StoredAccount,
  context: CommandContext,
): Promise<Result<Asked, string>> {
  const { word } = invocation;
  let handle = word;
  if (!word.includes('@')) {
    const labelled = await named(invocation, context);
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

/** Whose list {@link invocation} asks for. */
async function asked(
  invocation: Invocation,
  context: CommandContext,
): Promise<Result<Asked, string>> {
  const { word, as } = invocation;
  if (word === '') {
    return as === null ? self(context) : ok(own(as));
  }
  return as === null ? await named(invocation, context) : await namedAs(invocation, as, context);
}

/** The run of `/followers` or `/following`, by itself or {@link as} another account. */
export function followListRun(
  which: FollowList,
  as: StoredAccount | null = null,
): CommandDefinition['run'] {
  return placedRun(async (args, context): Promise<CommandOutcome> => {
    const subject = await asked({ which, word: args.trim(), as }, context);
    if (!subject.ok) {
      return fail(subject.error);
    }
    context.dispatchWindows(followsWindowOpen(subject.value, subject.value.accountKey, which));
    return OK;
  });
}

/**
 * {@link line} run as {@link account} when it is a follow list command, for
 * `/as`; null for any other line, which `/as` posts.
 */
export function followListAs(
  line: string,
  account: StoredAccount,
  context: CommandContext,
): Promise<CommandOutcome> | null {
  const parsed = parseInput(line);
  if (parsed.kind !== 'command' || (parsed.name !== 'followers' && parsed.name !== 'following')) {
    return null;
  }
  return followListRun(parsed.name, account)(parsed.rest, context);
}
