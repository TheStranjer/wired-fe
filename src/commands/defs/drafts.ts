/**
 * `/drafts` (decision 6, WFE-465): open the active account's unsent drafts as
 * their own window (src/features/drafts), placed by `--in` like any view.
 * `Ctrl+B D` runs it in either mode, the start menu has a row for it, and
 * `/as <account> /drafts` opens another account's (../asCommands).
 */

import { t } from '../../i18n/translate';
import { draftsWindowOpen } from '../../state/draftsWindow';
import { accountWindowRun } from '../openWindowRun';
import { IN_FLAG } from '../placementFlag';
import { tmuxBindings } from '../tmuxBindings';
import type { CommandDefinition } from '../types';

/** The `/drafts` definition. */
export const command: CommandDefinition = {
  name: 'drafts',
  usage: '/drafts',
  get summary(): string {
    return t('commands.defs.drafts.summary');
  },
  run: accountWindowRun(draftsWindowOpen),
  bindings: tmuxBindings('Shift+d', ''),
  flags: [IN_FLAG],
};
