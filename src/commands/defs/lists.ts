/**
 * `/lists` (decision 6): open the lists window of the active account, or of
 * the account `/as` names — every list with what can be done to it, and the
 * form for a new one (src/features/lists). `Ctrl+B l` runs it too.
 */
import { t } from '../../i18n/translate';
import { accountWindowOpen } from '../../state/accountWindow';
import { listsAccount } from '../listContext';
import { placedRun } from '../openWindowRun';
import { NOT_LOGGED_IN, OK, syncRun } from '../outcome';
import { IN_FLAG } from '../placementFlag';
import { tmuxBindings } from '../tmuxBindings';
import type { CommandContext, CommandDefinition, CommandOutcome } from '../types';

/** Open the lists window of the account the command runs as. */
function handle(_args: string, context: CommandContext): CommandOutcome {
  const account = listsAccount(context);
  if (account === null) {
    return NOT_LOGGED_IN;
  }
  context.dispatchWindows(accountWindowOpen('lists', account, context.state.activeAccountKey));
  return OK;
}

/** {@link handle} with `--in` placing the window it opens. */
const run = placedRun(syncRun(handle));

/** The `/lists` definition. */
export const command: CommandDefinition = {
  name: 'lists',
  get usage(): string {
    return t('commands.defs.lists.usage');
  },
  get summary(): string {
    return t('commands.defs.lists.summary');
  },
  run,
  runAs: async (account, args, context) =>
    await run(args, { ...context, asAccountKey: account.key }),
  bindings: tmuxBindings('l', ''),
  flags: [IN_FLAG],
};
