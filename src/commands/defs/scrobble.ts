/**
 * `/scrobble [<url>|<text>]` (decisions 6 and 23): post what you are listening
 * to. What each form does is ../scrobbleRun's. Only on backends with the
 * `scrobbles` capability; `Ctrl+B m` in both modes and `w m` in navigation.
 */

import { t } from '../../i18n/translate';
import { IN_FLAG } from '../placementFlag';
import { scrobbleRun } from '../scrobbleRun';
import { tmuxBindings } from '../tmuxBindings';
import type { CommandDefinition } from '../types';

/** The `/scrobble` definition. */
export const command: CommandDefinition = {
  name: 'scrobble',
  get usage(): string {
    return t('commands.defs.scrobble.usage');
  },
  get summary(): string {
    return t('commands.defs.scrobble.summary');
  },
  requires: 'scrobbles',
  run: scrobbleRun(),
  bindings: [...tmuxBindings('m', ''), { mode: 'navigation', chord: 'w m', args: '' }],
  flags: [IN_FLAG],
};
