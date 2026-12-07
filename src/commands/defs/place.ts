/**
 * `/place [go [@account]]` (decisions 6 and 22): check now whether the reader
 * has read further on another device, or with `go` go straight to the server's
 * place for an account, the focused window's by default. `Ctrl+B Shift+p`,
 * `w p` and the start menu's row run `/place go`. It only asks the shell, which
 * holds the session's places. The account's instance must keep a home marker.
 */

import { findAccount } from '../../accounts/findAccount';
import { requireFeature } from '../../capabilities/requireFeature';
import { literals } from '../../i18n/messages';
import { t } from '../../i18n/translate';
import { wordsOf } from '../../lib/words';
import { windowAccountKey } from '../../state/selectors';
import { activeWindow } from '../../windows/model';
import { notSignedInAs } from '../notSignedInAs';
import { NOT_LOGGED_IN, OK, fail, syncRun } from '../outcome';
import { tmuxBindings } from '../tmuxBindings';
import type { CommandContext, CommandDefinition, CommandOutcome } from '../types';
import { placeChoices } from '../windowChoices';

/** The forms of the command. */
function usage(): string {
  return t('commands.defs.place.usage', literals('go'));
}

/** The refusal unless the account's instance keeps a home marker; null when it does. */
function refusalFor(context: CommandContext, accountKey: string): CommandOutcome | null {
  const gate = requireFeature(context, accountKey, 'homeMarker');
  return gate.ok ? null : fail(gate.error);
}

/** Check every account; refused only when no signed-in account has a home marker. */
function check(context: CommandContext, windowId: string): CommandOutcome {
  const focused = windowAccountKey(context.state, windowId);
  if (focused === null) {
    return NOT_LOGGED_IN;
  }
  const none = context.state.accounts.every((account) => refusalFor(context, account.key) !== null);
  const refusal = none ? refusalFor(context, focused) : null;
  if (refusal === null) {
    context.dispatch({ type: 'placeRequest', request: { kind: 'check', windowId } });
  }
  return refusal ?? OK;
}

/** Go to the place of the account `word` names, else of the focused window's. */
function go(context: CommandContext, windowId: string, word: string | undefined): CommandOutcome {
  const { accounts } = context.state;
  const named = word === undefined ? null : findAccount(accounts, word);
  if (word !== undefined && named === null) {
    return notSignedInAs(word, accounts);
  }
  const accountKey = named?.key ?? windowAccountKey(context.state, windowId);
  if (accountKey === null) {
    return NOT_LOGGED_IN;
  }
  const refusal = refusalFor(context, accountKey);
  if (refusal === null) {
    context.dispatch({ type: 'placeRequest', request: { kind: 'go', windowId, accountKey } });
  }
  return refusal ?? OK;
}

/** Read the argument words and ask for what they say. */
function handle(args: string, context: CommandContext): CommandOutcome {
  const [word, account, ...rest] = wordsOf(args);
  const windowId = activeWindow(context.windows).id;
  if (word === undefined) {
    return check(context, windowId);
  }
  if (word.toLowerCase() !== 'go' || rest.length > 0) {
    return fail(t('commands.usage', { usage: usage() }));
  }
  return go(context, windowId, account);
}

/** The `/place` definition. */
export const command: CommandDefinition = {
  name: 'place',
  get usage(): string {
    return usage();
  },
  get summary(): string {
    return t('commands.defs.place.summary', literals('go'));
  },
  bindings: [...tmuxBindings('Shift+p', 'go'), { mode: 'navigation', chord: 'w p', args: 'go' }],
  run: syncRun(handle),
  choices: placeChoices,
};
