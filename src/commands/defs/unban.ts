/**
 * `/unban` (WFE-373, decision 6): lift a user's ban from the Matrix room of the focused window.
 * It exists only for an account whose instance has the `matrix` capability.
 * The power levels are checked first, so a user who may not sends nothing;
 * what {@link moderationRun} describes is the body.
 */

import { t } from '../../i18n/translate';
import { moderationRun } from '../roomModeration';
import type { CommandDefinition } from '../types';

/** The `/unban` definition. */
export const command: CommandDefinition = {
  name: 'unban',
  get usage(): string {
    return t('commands.defs.unban.usage');
  },
  get summary(): string {
    return t('commands.defs.unban.summary');
  },
  requires: 'matrix',
  run: moderationRun({
    action: 'unban',
    reason: false,
    usage: () => t('commands.defs.unban.usage'),
    done: (user) => t('commands.defs.unban.done', { user }),
  }),
};
