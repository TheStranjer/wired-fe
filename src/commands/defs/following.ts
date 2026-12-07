/**
 * `/following [label | @user@host]` (decision 6, WFE-460): open the window listing
 * whom an account follows; with no word, the window's own account. What
 * it resolves is {@link followListRun}'s business. `Ctrl+B <` and the
 * navigation sequence `w <` run it, and so does the count on a profile.
 */

import { t } from '../../i18n/translate';
import { followListRun } from '../followListRun';
import { IN_FLAG } from '../placementFlag';
import { tmuxBindings } from '../tmuxBindings';
import type { CommandDefinition } from '../types';

/** The `/following` definition. */
export const command: CommandDefinition = {
  name: 'following',
  get usage(): string {
    return t('commands.defs.following.usage');
  },
  get summary(): string {
    return t('commands.defs.following.summary');
  },
  run: followListRun('following'),
  bindings: [...tmuxBindings('<', ''), { mode: 'navigation', chord: 'w <', args: '' }],
  flags: [IN_FLAG],
};
