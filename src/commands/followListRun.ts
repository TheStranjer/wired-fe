/**
 * What `/followers` and `/following` share (decision 6, WFE-460): the window
 * opened for the list of the account asked about (./accountSubject). No word
 * means the window's own account, and `/as <account> /followers …` reads the
 * list through that account.
 */

import { type AccountSubject, accountSubject, ownSubject, withSubject } from './accountSubject';
import { placedRun } from './openWindowRun';
import { parseInput } from './parseInput';
import type { CommandContext, CommandDefinition, CommandOutcome } from './types';
import type { StoredAccount } from '../accounts/accountStore';
import { t } from '../i18n/translate';
import type { FollowList } from '../lib/followList';
import { type Result, err, ok } from '../lib/result';
import { followsWindowOpen } from '../state/followsWindow';
import { accountByKey, windowAccountKey } from '../state/selectors';
import { activeWindow } from '../windows/model';

/** The account the window acts as, for a command given no word. */
function self(context: CommandContext): Result<AccountSubject, string> {
  const { state } = context;
  const key = windowAccountKey(state, activeWindow(state.windows).id);
  const account = accountByKey(state, key);
  return account === null ? err(t('commands.not_logged_in')) : ok(ownSubject(account));
}

/** The run of `/followers` or `/following`, by itself or {@link as} another account. */
export function followListRun(
  which: FollowList,
  as: StoredAccount | null = null,
): CommandDefinition['run'] {
  return placedRun(async (args, context): Promise<CommandOutcome> => {
    const usage = t(`commands.defs.${which}.usage`);
    const subject = await accountSubject({ word: args.trim(), as, usage, self }, context);
    return withSubject(subject, (found) => {
      context.dispatchWindows(followsWindowOpen(found, found.accountKey, which));
    });
  });
}

/**
 * {@link line} run as {@link account} when it is a follow list command, for
 * `/as`; null for any other line.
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
