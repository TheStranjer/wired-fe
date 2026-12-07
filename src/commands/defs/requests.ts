/**
 * `/requests` (decision 6): open the pending follow requests of the active
 * account as their own window; `--in` places it. `Ctrl+B R` runs it.
 */

import { t } from '../../i18n/translate';
import { takesPlacement } from '../openWindowRun';
import { IN_FLAG } from '../placementFlag';
import { requestsRun } from '../requestsRun';
import { tmuxBindings } from '../tmuxBindings';
import type { CommandDefinition } from '../types';

/** The `/requests` definition. */
export const command: CommandDefinition = {
  name: 'requests',
  get usage(): string {
    return t('commands.defs.requests.usage');
  },
  get summary(): string {
    return t('commands.defs.requests.summary');
  },
  run: takesPlacement(async (args, context) => await requestsRun(args, context)),
  bindings: tmuxBindings('Shift+r', ''),
  flags: [IN_FLAG],
};
