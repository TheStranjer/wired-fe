/**
 * What `/listens` runs, by itself or through `/as` (decisions 6 and 23): the
 * listens window of the account asked about (./accountSubject). No word means
 * the posting account. The account that reads must be on an instance with
 * `scrobbles` (decision 5).
 */

import { type AccountSubject, accountSubject, ownSubject } from './accountSubject';
import { placedRun } from './openWindowRun';
import { OK, fail } from './outcome';
import { parseInput } from './parseInput';
import type { CommandContext, CommandDefinition, CommandOutcome } from './types';
import type { StoredAccount } from '../accounts/accountStore';
import { requireFeature } from '../capabilities/requireFeature';
import { t } from '../i18n/translate';
import { type Result, err, ok } from '../lib/result';
import { isAnonKey } from '../state/anonAccount';
import { listensWindowOpen } from '../state/listensWindow';
import { postingAccount } from '../state/postingAccount';
import { activeAccount, sessionHasFeature } from '../state/selectors';
import { activeWindow } from '../windows/model';

/** The posting account, else the active one, for a command given no word. */
function self(context: CommandContext): Result<AccountSubject, string> {
  const { state } = context;
  const posting = postingAccount(state, activeWindow(state.windows));
  const account = posting?.account ?? activeAccount(state);
  return account === null ? err(t('commands.not_logged_in')) : ok(ownSubject(account));
}

/** Why {@link accountKey}'s instance cannot show listens; null when it can. */
function refusal(context: CommandContext, accountKey: string | null): string | null {
  // A signed-out window has no account for the gate to name, only an instance.
  if (isAnonKey(accountKey) && sessionHasFeature(context.state, accountKey, 'scrobbles')) {
    return null;
  }
  const gate = requireFeature(context, accountKey, 'scrobbles');
  return gate.ok ? null : gate.error;
}

/** Open the listens {@link word} asks for, read by {@link as} when `/as` names one. */
async function open(
  word: string,
  as: StoredAccount | null,
  context: CommandContext,
): Promise<CommandOutcome> {
  const usage = t('commands.defs.listens.usage');
  const subject = await accountSubject({ word, as, usage, self }, context);
  if (!subject.ok) {
    return fail(subject.error);
  }
  const refused = refusal(context, subject.value.accountKey);
  if (refused !== null) {
    return fail(refused);
  }
  context.dispatchWindows(listensWindowOpen(subject.value, subject.value.accountKey));
  return OK;
}

/** The run of `/listens`, by itself or {@link as} another account. */
export function listensRun(as: StoredAccount | null = null): CommandDefinition['run'] {
  return placedRun(async (args, context) => await open(args.trim(), as, context));
}

/**
 * {@link line} run as {@link account} when it is `/listens`, for `/as`; null
 * for any other line.
 */
export function listensAs(
  line: string,
  account: StoredAccount,
  context: CommandContext,
): Promise<CommandOutcome> | null {
  const parsed = parseInput(line);
  if (parsed.kind !== 'command' || parsed.name !== 'listens') {
    return null;
  }
  return listensRun(account)(parsed.rest, context);
}
