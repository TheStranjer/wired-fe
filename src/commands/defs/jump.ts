/**
 * `/jump new` (decisions 6 and 21): scroll the focused window to the first post
 * that arrived below the reader. The reducer takes the buffer's own mark, and
 * the window's scrollback does the scrolling; with nothing new it only says so.
 */

import { literals } from '../../i18n/messages';
import { t } from '../../i18n/translate';
import { belowMark } from '../../state/bufferFresh';
import { bufferFor } from '../../state/selectors';
import { OK, fail, syncRun } from '../outcome';
import { tmuxBindings } from '../tmuxBindings';
import type { CommandContext, CommandDefinition, CommandOutcome } from '../types';
import { jumpChoices } from '../windowChoices';

/** The one argument form: `/jump new`. */
function usage(): string {
  return t('commands.defs.jump.usage', literals('new'));
}

/** Jump the focused window to its first new post, or say there is none. */
function handle(args: string, context: CommandContext): CommandOutcome {
  if (args.trim().toLowerCase() !== 'new') {
    return fail(t('commands.usage', { usage: usage() }));
  }
  const windowId = context.windows.activeId;
  if (belowMark(bufferFor(context.state, windowId)) === null) {
    context.print(t('commands.defs.jump.nothing'));
  } else {
    context.dispatch({ type: 'jumpNew', windowId });
  }
  return OK;
}

/** The `/jump` definition. */
export const command: CommandDefinition = {
  name: 'jump',
  get usage(): string {
    return usage();
  },
  get summary(): string {
    return t('commands.defs.jump.summary');
  },
  bindings: [...tmuxBindings('j', 'new'), { mode: 'navigation', chord: 'n', args: 'new' }],
  run: syncRun(handle),
  choices: jumpChoices,
};
