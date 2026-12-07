/**
 * `/scheduled [cancel <n> | move <n> <time>]` (decisions 6 and 24): the
 * posts waiting to go out. What it does is {@link scheduledRun}'s business.
 * `Ctrl+B Shift+s` opens the window.
 */

import { t } from '../../i18n/translate';
import { IN_FLAG } from '../placementFlag';
import { scheduledChoices } from '../scheduledChoices';
import { scheduledRun } from '../scheduledRun';
import { tmuxBindings } from '../tmuxBindings';
import type { CommandDefinition } from '../types';

/** The `/scheduled` definition. */
export const command: CommandDefinition = {
  name: 'scheduled',
  get usage(): string {
    return t('commands.defs.scheduled.usage');
  },
  get summary(): string {
    return t('commands.defs.scheduled.summary');
  },
  run: scheduledRun(),
  choices: scheduledChoices,
  bindings: tmuxBindings('Shift+s', ''),
  flags: [IN_FLAG],
};
