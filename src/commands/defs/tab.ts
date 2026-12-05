/**
 * `/tab next|prev` (decision 6; `]` and `[` in navigation mode): step the tab
 * of the focused window, wrapping at both ends. Which tabs there are depends
 * on the window's kind: a profile's Posts, Posts & replies and Media, or a
 * notifications window's filter chips (src/commands/notificationFilter).
 */

import { t } from '../../i18n/translate';
import { type FilterStep, isFilterStep } from '../../lib/notificationFilter';
import { steppedProfileTab } from '../../lib/profileTab';
import { activeWindow } from '../../windows/model';
import { filterNotifications } from '../notificationFilter';
import { OK, fail } from '../outcome';
import type { CommandContext, CommandDefinition, CommandOutcome } from '../types';

/** How to call it: command syntax only, so it is not translated. */
const USAGE = '/tab next|prev';

/** Take one {@link step} through the focused window's tabs. */
function stepTab(context: CommandContext, step: FilterStep): CommandOutcome {
  const win = activeWindow(context.state.windows);
  if (win.ref.kind === 'notifications') {
    return filterNotifications(context, step);
  }
  if (win.ref.kind !== 'profile') {
    return fail(t('commands.defs.tab.no_tabs'));
  }
  const tab = steppedProfileTab(win.tab ?? 'posts', step);
  context.dispatchWindows({ type: 'setTab', id: win.id, tab });
  return OK;
}

/** Step the way the argument says, or show the usage. */
const run: CommandDefinition['run'] = async (args, context) => {
  const word = args.trim().toLowerCase();
  return await Promise.resolve(
    isFilterStep(word)
      ? stepTab(context, word)
      : fail(t('commands.error_with_usage', { error: t('commands.defs.tab.which'), usage: USAGE })),
  );
};

/** The `/tab` definition. */
export const command: CommandDefinition = {
  name: 'tab',
  usage: USAGE,
  get summary(): string {
    return t('commands.defs.tab.summary');
  },
  run,
  bindings: [
    { mode: 'navigation', chord: '[', args: 'prev' },
    { mode: 'navigation', chord: ']', args: 'next' },
  ],
};
