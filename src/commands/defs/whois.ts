/**
 * `/whois [target] [posts|replies|media]` (aliases `/wi` and `/profile`;
 * decision 6, AGENTS.md "Windows, like IRC buffers"): open an account's
 * profile window, the way IRC's `/whois` answers *about* somebody. The target
 * resolves like the other account commands' (src/commands/targets): a first
 * word carrying an `@` is a handle the instance looks up, a post label names
 * that post's author, and otherwise the navigation selection's author stands —
 * so `Shift+w` in navigation mode whois's the post you are looking at. The
 * window shows the account's whois block and tabs above its posts
 * (src/features/profile); opening the same account twice activates the window
 * that already shows it. A last word naming a tab shows that tab; alone, it
 * sets the tab of the focused profile window. Whatever the resolver refuses —
 * no account, no such handle, nothing selected — is what the command says back.
 * `/profile edit` opens the editor of your own profile instead
 * (../editProfile), also on `Ctrl+B E` and navigation `w e`.
 */

import { literals } from '../../i18n/messages';
import { t } from '../../i18n/translate';
import { type ProfileTab, isProfileTab } from '../../lib/profileTab';
import { wordsOf } from '../../lib/words';
import { profileWindowOpen } from '../../state/profileWindow';
import { activeWindow } from '../../windows/model';
import { EDIT_WORD, openProfileEditor } from '../editProfile';
import { whoisChoices } from '../lookupChoices';
import { placedRun } from '../openWindowRun';
import { OK, fail } from '../outcome';
import { IN_FLAG } from '../placementFlag';
import { resolveAccountTarget } from '../targets';
import { tmuxBindings } from '../tmuxBindings';
import type { CommandContext, CommandDefinition, CommandOutcome } from '../types';

/** The arguments without a trailing tab word, and the tab it named, if any. */
function splitTab(args: string): { readonly rest: string; readonly tab?: ProfileTab } {
  const last = wordsOf(args).at(-1) ?? '';
  const word = last.toLowerCase();
  return isProfileTab(word)
    ? { rest: args.trimEnd().slice(0, -last.length).trim(), tab: word }
    : { rest: args };
}

/** Set the focused profile window's tab; false when the focused window is not a profile. */
function setFocusedTab(context: CommandContext, tab: ProfileTab): boolean {
  const focused = activeWindow(context.state.windows);
  if (focused.ref.kind !== 'profile' || context.placedByCaller === true) {
    return false;
  }
  context.dispatchWindows({ type: 'setTab', id: focused.id, tab });
  return true;
}

/** Resolve the account, then ask the window list for its profile window. */
async function handle(args: string, context: CommandContext): Promise<CommandOutcome> {
  if (args.trim().toLowerCase() === EDIT_WORD) {
    return openProfileEditor(context, null);
  }
  const { rest, tab } = splitTab(args);
  if (tab !== undefined && rest === '' && setFocusedTab(context, tab)) {
    return OK;
  }
  const target = await resolveAccountTarget(rest, context, 'read');
  if (!target.ok) {
    return fail(target.error);
  }
  const { account, accountKey } = target.value;
  context.dispatchWindows(profileWindowOpen(account, accountKey, tab));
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
  choices: whoisChoices,
  flags: [IN_FLAG],
};
