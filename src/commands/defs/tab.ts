/**
 * `/tab next|prev` (decision 6; `]` and `[` in navigation mode): step the tab
 * of the focused window, wrapping at both ends. Which tabs there are depends
 * on the window's kind: a profile's Posts, Posts & replies and Media, a
 * notifications window's filter chips (src/commands/notificationFilter), or an
 * engagement window's Favourites, Boosts and Reactions.
 */

import { requireFeature } from '../../capabilities/requireFeature';
import { t } from '../../i18n/translate';
import { steppedEngagementTab } from '../../lib/engagementTab';
import { type FilterStep, isFilterStep } from '../../lib/notificationFilter';
import { steppedProfileTab } from '../../lib/profileTab';
import { engagementStep } from '../../state/engagementWindow';
import { type WindowState, activeWindow } from '../../windows/model';
import { filterNotifications } from '../notificationFilter';
import { OK, fail } from '../outcome';
import type { CommandContext, CommandDefinition, CommandOutcome } from '../types';
import { tabChoices } from '../windowChoices';

/** How to call it: command syntax only, so it is not translated. */
const USAGE = '/tab next|prev';

/** Take one {@link step} through the tabs of the engagement window {@link win}. */
function stepEngagement(
  context: CommandContext,
  win: WindowState,
  step: FilterStep,
): CommandOutcome {
  const reactions = requireFeature(context, win.ref.accountKey, 'emojiReactions').ok;
  const tab = steppedEngagementTab(win.ref.tab ?? 'favourites', step, reactions);
  for (const action of engagementStep(win, tab)) {
    context.dispatchWindows(action);
  }
  return OK;
}

/** Take one {@link step} through the focused window's tabs. */
function stepTab(context: CommandContext, step: FilterStep): CommandOutcome {
  const win = activeWindow(context.state.windows);
  if (win.ref.kind === 'notifications') {
    return filterNotifications(context, step);
  }
  if (win.ref.kind === 'engagement') {
    return stepEngagement(context, win, step);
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
  choices: tabChoices,
};
