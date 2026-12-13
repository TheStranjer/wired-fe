/**
 * `/trending` (decisions 6 and 28, WFE-496): open the posts trending on the
 * posting account's server as their own window — the account plain text in the
 * focused window posts as, else the active one. `/as <account> /trending`
 * opens another account's. `Ctrl+B H` (shifted, "hot") and the navigation
 * sequence `w H` run it, and so does the pane menu's Trending row. Text after
 * the command is posted as that account; `--in` places the window. It exists
 * only where the instance has `trends` (decision 5), and the account it would
 * open is checked too, since it may live on another server than the active
 * one.
 */

import type { StoredAccount } from '../../accounts/accountStore';
import { requireFeature } from '../../capabilities/requireFeature';
import { t } from '../../i18n/translate';
import { accountWindowOpen } from '../../state/accountWindow';
import { postAsAccount } from '../../state/postAsWindowAccount';
import { postingAccount } from '../../state/postingAccount';
import { activeAccount } from '../../state/selectors';
import { activeWindow } from '../../windows/model';
import { accountWindowRun, takesPlacement } from '../openWindowRun';
import { fail } from '../outcome';
import { IN_FLAG } from '../placementFlag';
import { tmuxBindings } from '../tmuxBindings';
import type { CommandContext, CommandDefinition } from '../types';

/** Who plain text in the focused window posts as, else the active account. */
function posting(context: CommandContext): StoredAccount | null {
  const win = activeWindow(context.windows);
  return postingAccount(context.state, win)?.account ?? activeAccount(context.state);
}

/** The run that opens the trending posts of whoever {@link account} picks. */
function openFor(
  account: (context: CommandContext) => StoredAccount | null,
): CommandDefinition['run'] {
  const open = accountWindowRun(
    (opened, activeKey) => accountWindowOpen('trending', opened, activeKey),
    { postsText: postAsAccount, account },
  );
  return takesPlacement(async (args, context) => {
    const reader = account(context);
    // With nobody signed in there is no server to ask about; `open` refuses.
    if (reader !== null) {
      const gate = requireFeature(context, reader.key, 'trends');
      if (!gate.ok) {
        return fail(gate.error);
      }
    }
    return await open(args, context);
  });
}

/** The `/trending` definition. */
export const command: CommandDefinition = {
  name: 'trending',
  get usage(): string {
    return t('commands.defs.trending.usage');
  },
  get summary(): string {
    return t('commands.defs.trending.summary');
  },
  requires: 'trends',
  run: openFor(posting),
  runAs: async (account, args, context) => await openFor(() => account)(args, context),
  bindings: [...tmuxBindings('Shift+h', ''), { mode: 'navigation', chord: 'w Shift+h', args: '' }],
  flags: [IN_FLAG],
};
