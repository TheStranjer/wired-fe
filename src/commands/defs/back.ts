/**
 * `/back` (decision 6, WFE-378): mark the acting Matrix account `online`
 * again and clear its status message; from then on the sync loop follows the
 * page's activity once more. The command exists only for an account whose
 * instance has the `matrix` capability (`requires`, decision 5).
 */

import { t } from '../../i18n/translate';
import { runPresence } from '../matrixPresence';
import type { CommandDefinition } from '../types';

/** The `/back` definition. */
export const command: CommandDefinition = {
  name: 'back',
  get usage(): string {
    return t('commands.defs.back.usage');
  },
  get summary(): string {
    return t('commands.defs.back.summary');
  },
  requires: 'matrix',
  run: async (_args, context) =>
    await runPresence(context, { presence: 'online', statusMsg: '' }, t('commands.defs.back.set')),
};
