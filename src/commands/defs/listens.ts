/**
 * `/listens [label | @user@host]` (decisions 6 and 23): open the window of an
 * account's listening history; with no word, the posting account's. What it
 * resolves is {@link listensRun}'s business. `Ctrl+B M` and the navigation
 * sequence `w M` run it, and so does the button on a profile. It exists only
 * where the instance has `scrobbles` (decision 5).
 */

import { t } from '../../i18n/translate';
import { listensRun } from '../listensRun';
import { IN_FLAG } from '../placementFlag';
import { tmuxBindings } from '../tmuxBindings';
import type { CommandDefinition } from '../types';

/** The `/listens` definition. */
export const command: CommandDefinition = {
  name: 'listens',
  get usage(): string {
    return t('commands.defs.listens.usage');
  },
  get summary(): string {
    return t('commands.defs.listens.summary');
  },
  requires: 'scrobbles',
  run: listensRun(),
  bindings: [...tmuxBindings('Shift+m', ''), { mode: 'navigation', chord: 'w Shift+m', args: '' }],
  flags: [IN_FLAG],
};
