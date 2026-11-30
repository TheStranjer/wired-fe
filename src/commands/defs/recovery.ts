/**
 * `/recovery` (WFE-392, decision 6, decision 13): open the recovery window of
 * the active account. It says whether the account has secret storage and its
 * recovery key; when it has none, it offers to set it up and shows the new
 * recovery key once. An existing key is never shown again, because it is not
 * stored here. It floats unless `--in` or the `recovery` kind's setting places
 * it elsewhere, and exists only for an account whose instance has the `matrix`
 * capability.
 */

import { t } from '../../i18n/translate';
import { recoveryWindowOpen } from '../../state/recoveryWindow';
import { accountWindowRun } from '../openWindowRun';
import type { CommandDefinition } from '../types';

/** The `/recovery` definition. */
export const command: CommandDefinition = {
  name: 'recovery',
  get usage(): string {
    return t('commands.defs.recovery.usage');
  },
  get summary(): string {
    return t('commands.defs.recovery.summary');
  },
  requires: 'matrix',
  run: accountWindowRun((account) => recoveryWindowOpen(account.key)),
};
