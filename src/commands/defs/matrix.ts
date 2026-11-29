/**
 * `/matrix enable` (decision 6, decision 8, decision 20): give the active
 * account Matrix. An account that signed in before the Matrix scopes existed,
 * or whose `whoami` did not confirm them, has no Matrix; this runs the login
 * again for it with the extra scopes (`urn:matrix:client:api:*` and a fresh
 * device scope), so the account comes back from the authorize page with a
 * token that carries them. The command exists only for an account whose
 * instance has the `matrix` capability (`requires`, decision 5).
 */

import { requireFeature } from '../../capabilities/requireFeature';
import { t } from '../../i18n/translate';
import { activeAccount } from '../../state/selectors';
import { startLogin } from '../connectLogin';
import { NOT_LOGGED_IN, OK, fail } from '../outcome';
import type { CommandContext, CommandDefinition, CommandOutcome } from '../types';

/** The one form of the command: /help shows it, a bad argument echoes it. */
function usageError(): CommandOutcome {
  return fail(t('commands.defs.matrix.usage_error', { usage: t('commands.defs.matrix.usage') }));
}

/** Sign the active account in again with the Matrix scopes and send the browser to the authorize page. */
async function enable(context: CommandContext): Promise<CommandOutcome> {
  const account = activeAccount(context.state);
  if (account === null) {
    return NOT_LOGGED_IN;
  }
  const gate = requireFeature(context, account.key, 'matrix');
  if (!gate.ok) {
    return fail(gate.error);
  }
  const started = await startLogin(context, account.origin, gate.value.matrix);
  if (!started.ok) {
    return fail(started.error);
  }
  context.print(t('commands.defs.matrix.opening', { origin: started.value.origin }));
  context.navigate(started.value.url);
  return OK;
}

/** Read the argument words and do the one thing they ask for. */
async function handle(args: string, context: CommandContext): Promise<CommandOutcome> {
  return args.trim() === 'enable' ? enable(context) : usageError();
}

/** The `/matrix` definition. */
export const command: CommandDefinition = {
  name: 'matrix',
  get usage(): string {
    return t('commands.defs.matrix.usage');
  },
  get summary(): string {
    return t('commands.defs.matrix.summary');
  },
  requires: 'matrix',
  run: handle,
};
