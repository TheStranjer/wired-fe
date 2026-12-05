/**
 * `/accept [@handle | label]` (decision 6): let an account that asked to
 * follow do so. {@link followRequestRun} resolves the request and answers it.
 * `Shift+y` in navigation mode accepts the selected follow request (`y` is
 * `/copy`).
 */

import { t } from '../../i18n/translate';
import { followRequestRun } from '../followRequestRun';
import type { CommandDefinition } from '../types';

/** The `/accept` definition. */
export const command: CommandDefinition = {
  name: 'accept',
  get usage(): string {
    return t('commands.defs.accept.usage');
  },
  get summary(): string {
    return t('commands.defs.accept.summary');
  },
  run: followRequestRun('authorize'),
  bindings: [{ mode: 'navigation', chord: 'Shift+y', args: '' }],
};
