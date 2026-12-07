/**
 * `/followers [label | @user@host]` (decision 6, WFE-460): open the window listing
 * who follows an account; with no word, the window's own account. What
 * it resolves is {@link followListRun}'s business. `Ctrl+B >` and the
 * navigation sequence `w >` run it, and so does the count on a profile.
 */

import { t } from '../../i18n/translate';
import { followListRun } from '../followListRun';
import { IN_FLAG } from '../placementFlag';
import { tmuxBindings } from '../tmuxBindings';
import type { CommandDefinition } from '../types';

/** The `/followers` definition. */
export const command: CommandDefinition = {
  name: 'followers',
  get usage(): string {
    return t('commands.defs.followers.usage');
  },
  get summary(): string {
    return t('commands.defs.followers.summary');
  },
  run: followListRun('followers'),
  bindings: [...tmuxBindings('>', ''), { mode: 'navigation', chord: 'w >', args: '' }],
  flags: [IN_FLAG],
};
