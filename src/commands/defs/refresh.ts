/**
 * `/refresh` (decisions 6 and 21): catch the focused window up with what it
 * missed; `/refresh all` every window shown in a pane or float of the active
 * desktop. It only asks: each window's own loader answers the `catchUp` action.
 */

import { literals } from '../../i18n/messages';
import { t } from '../../i18n/translate';
import { shownPanes } from '../../windows/desktopPanes';
import { activeDesktop } from '../../windows/desktops';
import { OK, fail, syncRun } from '../outcome';
import { refreshChoices } from '../scheduledChoices';
import { tmuxBindings } from '../tmuxBindings';
import type { CommandContext, CommandDefinition, CommandOutcome } from '../types';

/** The one argument form: `/refresh [all]`. */
function usage(): string {
  return t('commands.defs.refresh.usage', literals('all'));
}

/** The windows every pane and float of the active desktop shows, each once. */
function shownWindows(context: CommandContext): readonly string[] {
  const panes = shownPanes(activeDesktop(context.state.layout));
  return [...new Set(panes.map((pane) => pane.windowId))];
}

/** Ask the windows {@link args} name to catch up. */
function handle(args: string, context: CommandContext): CommandOutcome {
  const word = args.trim().toLowerCase();
  if (word !== '' && word !== 'all') {
    return fail(t('commands.usage', { usage: usage() }));
  }
  const windows = word === 'all' ? shownWindows(context) : [context.windows.activeId];
  for (const windowId of windows) {
    context.dispatch({ type: 'catchUp', windowId });
  }
  return OK;
}

/** The `/refresh` definition. */
export const command: CommandDefinition = {
  name: 'refresh',
  get usage(): string {
    return usage();
  },
  get summary(): string {
    return t('commands.defs.refresh.summary', literals('all'));
  },
  bindings: [...tmuxBindings('r', ''), { mode: 'navigation', chord: 'w r', args: '' }],
  run: syncRun(handle),
  choices: refreshChoices,
};
