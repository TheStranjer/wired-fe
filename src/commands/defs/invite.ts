/**
 * `/invite` (WFE-373, decision 6): invite a user to the Matrix room of the focused window.
 * It exists only for an account whose instance has the `matrix` capability.
 * The power levels are checked first, so a user who may not sends nothing;
 * what {@link moderationRun} describes is the body.
 */

import { t } from '../../i18n/translate';
import { moderationRun } from '../roomModeration';
import type { CommandDefinition } from '../types';

/** The `/invite` definition. */
export const command: CommandDefinition = {
  name: 'invite',
  get usage(): string {
    return t('commands.defs.invite.usage');
  },
  get summary(): string {
    return t('commands.defs.invite.summary');
  },
  requires: 'matrix',
  run: moderationRun({
    action: 'invite',
    reason: false,
    usage: () => t('commands.defs.invite.usage'),
    done: (user) => t('commands.defs.invite.done', { user }),
  }),
};
