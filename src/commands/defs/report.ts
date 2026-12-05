/**
 * `/report [label | @user@host] [comment…]` (decisions 6 and 27): open the
 * dialog that reports an account to the moderators. A label, or the selected
 * post, opens it with that post ticked; a handle opens it with none. The words
 * after the target become the comment. `Ctrl+B !` runs it on the selected
 * post, and a card's `⋯` → Report… and a profile's menu run it too. Opening is
 * all any of them does: sending is the dialog's own button.
 */

import { t } from '../../i18n/translate';
import { reportRun } from '../reportRun';
import { tmuxBindings } from '../tmuxBindings';
import type { CommandDefinition } from '../types';

/** The `/report` definition. */
export const command: CommandDefinition = {
  name: 'report',
  get usage(): string {
    return t('commands.defs.report.usage');
  },
  get summary(): string {
    return t('commands.defs.report.summary');
  },
  run: reportRun(),
  bindings: tmuxBindings('!', ''),
};
