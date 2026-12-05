/**
 * The filter half of `/notifications`: a filter word sets the filter of the
 * focused notifications window, else opens or focuses the active account's and
 * sets it there; `next` and `prev` cycle the focused one's.
 */

import { NOT_LOGGED_IN, OK, fail } from './outcome';
import type { CommandContext, CommandOutcome } from './types';
import type { StoredAccount } from '../accounts/accountStore';
import { requireFeature } from '../capabilities/requireFeature';
import { t } from '../i18n/translate';
import {
  type FilterStep,
  type NotificationFilter,
  isFilterStep,
  steppedFilter,
} from '../lib/notificationFilter';
import { notificationFilterOf, notificationFiltersFor } from '../state/notificationFilter';
import { notificationsWindowOpen } from '../state/notificationsWindow';
import type { OpenAction } from '../state/placement';
import { accountByKey, activeAccount } from '../state/selectors';
import { type WindowState, activeWindow, windowId } from '../windows/model';

/** Where a filter goes: the window, its account, and the open that makes it first, if any. */
type Target = {
  readonly id: string;
  readonly account: StoredAccount;
  readonly open: OpenAction | null;
};

/** The focused notifications window {@link win}, else the active account's; null without an account. */
function targetOf(context: CommandContext, win: WindowState): Target | null {
  const focused = win.ref.kind === 'notifications';
  const account = focused
    ? accountByKey(context.state, win.ref.accountKey)
    : activeAccount(context.state);
  if (account === null) {
    return null;
  }
  if (focused) {
    return { id: win.id, account, open: null };
  }
  const open = notificationsWindowOpen(account, context.state.activeAccountKey);
  return { id: windowId(open.ref), account, open };
}

/** The filter {@link word} asks for in window {@link id}. */
function wanted(
  context: CommandContext,
  id: string,
  word: NotificationFilter | FilterStep,
): NotificationFilter {
  if (!isFilterStep(word)) {
    return word;
  }
  const filters = notificationFiltersFor(context.state, id);
  return steppedFilter(filters, notificationFilterOf(context.state, id), word);
}

/** Do what `/notifications <word>` asks. */
export function filterNotifications(
  context: CommandContext,
  word: NotificationFilter | FilterStep,
): CommandOutcome {
  const win = activeWindow(context.state.windows);
  if (isFilterStep(word) && win.ref.kind !== 'notifications') {
    return fail(t('commands.defs.notifications.not_focused'));
  }
  const target = targetOf(context, win);
  if (target === null) {
    return NOT_LOGGED_IN;
  }
  const filter = wanted(context, target.id, word);
  if (filter === 'reactions') {
    const gate = requireFeature(context, target.account.key, 'emojiReactions');
    if (!gate.ok) {
      return fail(gate.error);
    }
  }
  if (target.open !== null) {
    context.dispatchWindows(target.open);
  }
  context.dispatchWindows({ type: 'setFilter', id: target.id, filter });
  return OK;
}
