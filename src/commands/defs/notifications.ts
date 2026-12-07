/**
 * `/notifications` (decision 6, aliases `/n` and `/notifs`): open the active
 * account's notifications as their own window (AGENTS.md "Windows, like IRC
 * buffers"). From there the window is reached like any other — `/win N`,
 * `Alt+N`, a click on the status line — and opening it again only activates
 * the window that already shows it, which is what the window reducer does with
 * an `open` for a view it has. A filter word (`mentions`, `boosts`…) sets the
 * window's filter, and `next`/`prev` cycle it (src/commands/notificationFilter;
 * the `]`/`[` keys do the same through `/tab`). Other text after the command is posted as
 * the active account, as typing it in the window would (WFE-283): the list is
 * not a timeline, so the post is only confirmed, not added to it
 * (src/state/postAsWindowAccount). `--in` places the window. Without an
 * account there is no notification list to open, so the command says what to
 * type instead.
 */

import { t } from '../../i18n/translate';
import {
  type FilterStep,
  type NotificationFilter,
  isFilterStep,
  isNotificationFilter,
} from '../../lib/notificationFilter';
import { notificationsWindowOpen } from '../../state/notificationsWindow';
import { postAsAccount } from '../../state/postAsWindowAccount';
import { filterNotifications } from '../notificationFilter';
import { notificationChoices } from '../notificationWords';
import { accountWindowRun, placedRun, splitPlacement, takesPlacement } from '../openWindowRun';
import { IN_FLAG } from '../placementFlag';
import type { CommandDefinition } from '../types';

/** Opens the window, posting any text. */
const openRun = accountWindowRun(notificationsWindowOpen, { postsText: postAsAccount });

/** The filter or cycling word the arguments are, `--in` aside; null for anything else. */
function filterWord(args: string): NotificationFilter | FilterStep | null {
  const placed = splitPlacement(args);
  const word = placed.ok ? placed.value.rest.trim().toLowerCase() : '';
  return isNotificationFilter(word) || isFilterStep(word) ? word : null;
}

/** A filter word sets the filter, the window placed as `--in` says; anything else opens. */
const run: CommandDefinition['run'] = takesPlacement(async (args, context) => {
  const word = filterWord(args);
  if (word === null) {
    return await openRun(args, context);
  }
  const filter = placedRun(
    async (_rest, placed) => await Promise.resolve(filterNotifications(placed, word)),
  );
  return await filter(args, context);
});

/** The `/notifications` definition. */
export const command: CommandDefinition = {
  name: 'notifications',
  aliases: ['n', 'notifs'],
  get usage(): string {
    return t('commands.defs.notifications.usage');
  },
  get summary(): string {
    return t('commands.defs.notifications.summary');
  },
  run,
  choices: notificationChoices,
  flags: [IN_FLAG],
};
