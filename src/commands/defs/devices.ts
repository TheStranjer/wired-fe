/**
 * `/devices` (WFE-402, decision 6, decision 13, decision 20): open the sessions
 * of the active Matrix account as its own window, where they can be verified,
 * renamed and signed out. It opens like any window (`--in`, the `devices`
 * kind's setting, the default placement), and asking again only shows the
 * window that is open. It exists only for an account whose instance has the
 * `matrix` capability.
 */

import { t } from '../../i18n/translate';
import { devicesWindowOpen } from '../../state/devicesWindow';
import { accountWindowRun } from '../openWindowRun';
import type { CommandDefinition } from '../types';

/** The `/devices` definition. */
export const command: CommandDefinition = {
  name: 'devices',
  get usage(): string {
    return t('commands.defs.devices.usage');
  },
  get summary(): string {
    return t('commands.defs.devices.summary');
  },
  requires: 'matrix',
  run: accountWindowRun((account) => devicesWindowOpen(account.key)),
};
