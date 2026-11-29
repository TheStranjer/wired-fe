/**
 * `/rooms` (WFE-372, decision 6, decision 13): open the Matrix rooms list of
 * the active account as its own window: its invites, direct messages and
 * rooms. It opens in a split to the right unless `--in` or the `rooms` kind's
 * setting places it elsewhere; asking again only shows the window that is
 * open. It exists only for an account whose instance has the `matrix`
 * capability.
 */

import { t } from '../../i18n/translate';
import { roomsWindowOpen } from '../../state/roomsWindow';
import { accountWindowRun } from '../openWindowRun';
import type { CommandDefinition } from '../types';

/** The `/rooms` definition. */
export const command: CommandDefinition = {
  name: 'rooms',
  get usage(): string {
    return t('commands.defs.rooms.usage');
  },
  get summary(): string {
    return t('commands.defs.rooms.summary');
  },
  requires: 'matrix',
  run: accountWindowRun((account) => roomsWindowOpen(account.key)),
};
