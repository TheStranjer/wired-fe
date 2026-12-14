/**
 * `/connected` (decisions 6 and 28, WFE-492): open the posting account's
 * Connected timeline as its own window — the account plain text in the
 * focused window posts as, else the active one. `/as <account> /connected`
 * opens another account's. `Ctrl+B C` (shifted) and the navigation sequence
 * `w C` run it, and so does the pane menu's Connected row. Text after the
 * command is posted as that account; `--in` places the window. It exists only
 * where the instance has `connectedTimeline` (decision 5), and the account it
 * would open is checked too, since it may live on another server than the
 * active one; it is refused as well when that account's consent is `off`.
 */

import type { StoredAccount } from '../../accounts/accountStore';
import { requireFeature } from '../../capabilities/requireFeature';
import { literals } from '../../i18n/messages';
import { t } from '../../i18n/translate';
import { accountWindowOpen } from '../../state/accountWindow';
import { consentOf } from '../../state/connectedConsent';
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

/** The run that opens the Connected timeline of whoever {@link account} picks. */
function openFor(
  account: (context: CommandContext) => StoredAccount | null,
): CommandDefinition['run'] {
  const open = accountWindowRun(
    (opened, activeKey) => accountWindowOpen('connected', opened, activeKey),
    { postsText: postAsAccount, account },
  );
  return takesPlacement(async (args, context) => {
    const reader = account(context);
    // With nobody signed in there is no server to ask about; `open` refuses.
    if (reader !== null) {
      const gate = requireFeature(context, reader.key, 'connectedTimeline');
      if (!gate.ok) {
        return fail(gate.error);
      }
      if (consentOf(context.state, reader.key) === 'off') {
        return fail(t('commands.defs.connected.off', literals('consent', 'connected')));
      }
    }
    return await open(args, context);
  });
}

/** The `/connected` definition. */
export const command: CommandDefinition = {
  name: 'connected',
  get usage(): string {
    return t('commands.defs.connected.usage');
  },
  get summary(): string {
    return t('commands.defs.connected.summary');
  },
  requires: 'connectedTimeline',
  run: openFor(posting),
  runAs: async (account, args, context) => await openFor(() => account)(args, context),
  bindings: [...tmuxBindings('Shift+c', ''), { mode: 'navigation', chord: 'w Shift+c', args: '' }],
  flags: [IN_FLAG],
};
