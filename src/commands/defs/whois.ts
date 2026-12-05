/**
 * `/whois [target]` (aliases `/wi` and `/profile`; decision 6, AGENTS.md
 * "Windows, like IRC buffers"): open an account's profile window, the way
 * IRC's `/whois` answers *about* somebody. The target resolves like the other
 * account commands' (src/commands/targets): a first word carrying an `@` is a
 * handle the instance looks up, a post label names that post's author, and
 * otherwise the navigation selection's author stands — so `Shift+w` in navigation
 * mode whois's the post you are looking at. The window shows the account's
 * whois block above its posts (src/features/profile); opening the same
 * account twice activates the window that already shows it. Whatever the
 * resolver refuses — no account, no such handle, nothing selected — is what
 * the command says back. `/profile edit` opens the editor of your own
 * profile instead (../editProfile), also on `Ctrl+B E` and navigation `w e`.
 */

import { literals } from '../../i18n/messages';
import { t } from '../../i18n/translate';
import { profileWindowOpen } from '../../state/profileWindow';
import { EDIT_WORD, openProfileEditor } from '../editProfile';
import { placedRun } from '../openWindowRun';
import { OK, fail } from '../outcome';
import { resolveAccountTarget } from '../targets';
import { tmuxBindings } from '../tmuxBindings';
import type { CommandContext, CommandDefinition, CommandOutcome } from '../types';

/** Resolve the account, then ask the window list for its profile window. */
async function handle(args: string, context: CommandContext): Promise<CommandOutcome> {
  if (args.trim().toLowerCase() === EDIT_WORD) {
    return openProfileEditor(context, null);
  }
  const target = await resolveAccountTarget(args, context, 'read');
  if (!target.ok) {
    return fail(target.error);
  }
  const { account, accountKey } = target.value;
  context.dispatchWindows(profileWindowOpen(account, accountKey));
  return OK;
}

/** The `/whois` (aliases `/wi`, `/profile`) definition. */
export const command: CommandDefinition = {
  name: 'whois',
  aliases: ['wi', 'profile'],
  get usage(): string {
    return t('commands.defs.whois.usage', literals(EDIT_WORD));
  },
  get summary(): string {
    return t('commands.defs.whois.summary', literals(EDIT_WORD));
  },
  run: placedRun(handle),
  bindings: [
    { mode: 'navigation', chord: 'Shift+w', args: '' },
    ...tmuxBindings('Shift+e', EDIT_WORD),
    { mode: 'navigation', chord: 'w e', args: EDIT_WORD },
  ],
};
