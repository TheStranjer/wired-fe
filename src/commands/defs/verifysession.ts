/**
 * `/verifysession` (WFE-396, decision 6, decision 13): open the verify-this-device
 * window of the active account, where a new device is verified with the
 * recovery key or by another device. It floats unless `--in` or the
 * `verifyDevice` kind's setting places it elsewhere, and exists only for an
 * account whose instance has the `matrix` capability.
 */

import { t } from '../../i18n/translate';
import { verifyDeviceWindowOpen } from '../../state/verifyDeviceWindow';
import { accountWindowRun } from '../openWindowRun';
import type { CommandDefinition } from '../types';

/** The `/verifysession` definition. */
export const command: CommandDefinition = {
  name: 'verifysession',
  get usage(): string {
    return t('commands.defs.verifysession.usage');
  },
  get summary(): string {
    return t('commands.defs.verifysession.summary');
  },
  requires: 'matrix',
  run: accountWindowRun((account) => verifyDeviceWindowOpen(account.key)),
};
