/**
 * `/actors [label]` (decision 6 and 15, navigation `x`): show or hide everyone
 * in the grouped notifications about a post, what the group card's `show all`
 * button does. The post resolves as the other post commands' does; every group
 * about it (favourites, boosts, each reaction) opens, and when all are already
 * open they close. A post with no group, or a window drawn as IRC lines, is
 * refused. It only reads.
 */

import { t } from '../../i18n/translate';
import { groupNotifications } from '../../state/notificationGroups';
import { bufferFor, displayFor } from '../../state/selectors';
import { activeWindow } from '../../windows/model';
import { OK, fail, syncRun } from '../outcome';
import { targetLabel } from '../statusLabel';
import { resolveStatusTarget } from '../targets';
import type { CommandContext, CommandDefinition, CommandOutcome } from '../types';

/** The keys of the groups the window draws about the post `statusId`. */
function groupKeys(context: CommandContext, windowId: string, statusId: string): readonly string[] {
  if (displayFor(context.state, windowId).density !== 'cards') {
    return [];
  }
  return groupNotifications(bufferFor(context.state, windowId).lines).flatMap((item) =>
    item.kind === 'group' && item.statusId === statusId ? [item.key] : [],
  );
}

/** Open the post's closed groups, or close them all when none is closed. */
function handle(args: string, context: CommandContext): CommandOutcome {
  const target = resolveStatusTarget(args, context, 'read');
  if (!target.ok) {
    return fail(target.error);
  }
  const { status } = target.value;
  const windowId = activeWindow(context.windows).id;
  const keys = groupKeys(context, windowId, status.id);
  if (keys.length === 0) {
    return fail(t('commands.defs.actors.no_group', { label: targetLabel(context, status) }));
  }
  const { revealed } = bufferFor(context.state, windowId);
  const closed = keys.filter((key) => !revealed.has(key));
  for (const key of closed.length === 0 ? keys : closed) {
    context.dispatch({ type: 'toggleReveal', windowId, key });
  }
  return OK;
}

/** The `/actors` definition. */
export const command: CommandDefinition = {
  name: 'actors',
  usage: '/actors [label]',
  get summary(): string {
    return t('commands.defs.actors.summary');
  },
  run: syncRun(handle),
  bindings: [{ mode: 'navigation', chord: 'x', args: '' }],
};
