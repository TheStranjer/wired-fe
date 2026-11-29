/**
 * `/away [message]` (decision 6, WFE-378): mark the acting Matrix account
 * `unavailable`, with the message as its status, until `/back`. The sync loop
 * keeps `unavailable` while the reader is away, whatever the page's activity.
 * The command exists only for an account whose instance has the `matrix`
 * capability (`requires`, decision 5).
 */

import { t } from '../../i18n/translate';
import { runPresence } from '../matrixPresence';
import type { CommandDefinition } from '../types';

/** The `/away` definition. */
export const command: CommandDefinition = {
  name: 'away',
  get usage(): string {
    return t('commands.defs.away.usage');
  },
  get summary(): string {
    return t('commands.defs.away.summary');
  },
  requires: 'matrix',
  run: async (args, context) => {
    const message = args.trim();
    if (message === '') {
      return await runPresence(context, { presence: 'unavailable' }, t('commands.defs.away.set'));
    }
    return await runPresence(
      context,
      { presence: 'unavailable', statusMsg: message },
      t('commands.defs.away.set_with_message', { message }),
    );
  },
};
