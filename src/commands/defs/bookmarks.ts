/**
 * `/bookmarks` (decision 6, WFE-464): open the posting account's bookmarks as
 * their own window — the account plain text in the focused window posts as,
 * else the active one. `/as <account> /bookmarks` opens another account's.
 * `Ctrl+B B` runs it, and so does the start menu's Bookmarks row. Text after
 * the command is posted as that account, as typing it in the window would;
 * `--in` places the window. Without an account there is nothing to open.
 */

import type { StoredAccount } from '../../accounts/accountStore';
import { t } from '../../i18n/translate';
import { bookmarksWindowOpen } from '../../state/bookmarksWindow';
import { postAsAccount } from '../../state/postAsWindowAccount';
import { postingAccount } from '../../state/postingAccount';
import { activeAccount } from '../../state/selectors';
import { activeWindow } from '../../windows/model';
import { accountWindowRun } from '../openWindowRun';
import { IN_FLAG } from '../placementFlag';
import { tmuxBindings } from '../tmuxBindings';
import type { CommandContext, CommandDefinition } from '../types';

/** Who plain text in the focused window posts as, else the active account. */
function posting(context: CommandContext): StoredAccount | null {
  const win = activeWindow(context.windows);
  return postingAccount(context.state, win)?.account ?? activeAccount(context.state);
}

/** The run that opens the bookmarks of whoever {@link account} picks. */
function openFor(
  account: (context: CommandContext) => StoredAccount | null,
): CommandDefinition['run'] {
  return accountWindowRun(bookmarksWindowOpen, { postsText: postAsAccount, account });
}

/** The `/bookmarks` definition. */
export const command: CommandDefinition = {
  name: 'bookmarks',
  get usage(): string {
    return t('commands.defs.bookmarks.usage');
  },
  get summary(): string {
    return t('commands.defs.bookmarks.summary');
  },
  run: openFor(posting),
  runAs: async (account, args, context) => await openFor(() => account)(args, context),
  bindings: tmuxBindings('Shift+b', ''),
  flags: [IN_FLAG],
};
