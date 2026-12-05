/**
 * Opening an account's followers or following window (decision 13, WFE-460):
 * the transition `/followers` and `/following` ask for. The window's target is
 * the account's id and `which` names the list, so each account's two lists are
 * two windows and opening one again finds it.
 */

import { t } from '../i18n/translate';
import type { FollowList } from '../lib/followList';
import type { WindowsAction } from '../windows/reducer';

/** The open variant of the window list's vocabulary, which this builds. */
type OpenAction = Extract<WindowsAction, { readonly type: 'open' }>;

/** The account a list is about: its id and its full handle, without a leading `@`. */
export type FollowSubject = {
  readonly id: string;
  readonly handle: string;
};

/**
 * The window-list transition that opens {@link which} list of {@link subject},
 * read through {@link accountKey} and titled `followers · @alice@host`.
 */
export function followsWindowOpen(
  subject: FollowSubject,
  accountKey: string | null,
  which: FollowList,
): OpenAction {
  const { id, handle } = subject;
  return {
    type: 'open',
    ref: { kind: 'follows', accountKey, target: id, which },
    title: t(`state.${which}_title`, { handle }),
  };
}
