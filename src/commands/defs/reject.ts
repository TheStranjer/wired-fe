/**
 * `/reject [@handle | label]` (decision 6): turn down an account that asked
 * to follow, without asking first. {@link followRequestRun} resolves the
 * request and answers it. `Shift+n` in navigation mode rejects the selected
 * follow request.
 */

import { t } from '../../i18n/translate';
import { followRequestRun } from '../followRequestRun';
import type { CommandDefinition } from '../types';

/** The `/reject` definition. */
export const command: CommandDefinition = {
  name: 'reject',
  get usage(): string {
    return t('commands.defs.reject.usage');
  },
  get summary(): string {
    return t('commands.defs.reject.summary');
  },
  run: followRequestRun('reject'),
  bindings: [{ mode: 'navigation', chord: 'Shift+n', args: '' }],
};
