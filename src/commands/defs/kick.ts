/**
 * `/kick` (WFE-373, decision 6): kick a user out of the Matrix room of the focused window, with an optional reason.
 * It exists only for an account whose instance has the `matrix` capability.
 * The power levels are checked first, so a user who may not sends nothing;
 * what {@link moderationRun} describes is the body.
 */

import { t } from '../../i18n/translate';
import { moderationRun } from '../roomModeration';
import type { CommandDefinition } from '../types';

/** The `/kick` definition. */
export const command: CommandDefinition = {
  name: 'kick',
  get usage(): string {
    return t('commands.defs.kick.usage');
  },
  get summary(): string {
    return t('commands.defs.kick.summary');
  },
  requires: 'matrix',
  run: moderationRun({
    action: 'kick',
    reason: true,
    usage: () => t('commands.defs.kick.usage'),
    done: (user) => t('commands.defs.kick.done', { user }),
  }),
};
