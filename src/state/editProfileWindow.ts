/**
 * Opening an account's profile editor: the one transition `/profile edit` and
 * the Edit profile button ask for. There is one per account, so opening it
 * again finds the window that already shows it (src/windows/reducer).
 */

import type { OpenAction } from './placement';
import type { StoredAccount } from '../accounts/accountStore';
import { t } from '../i18n/translate';

/** The window-list transition that opens the editor of {@link account}'s profile. */
export function editProfileWindowOpen(account: Pick<StoredAccount, 'key' | 'handle'>): OpenAction {
  return {
    type: 'open',
    ref: { kind: 'editProfile', accountKey: account.key, target: null },
    title: t('state.edit_profile_title', { handle: account.handle }),
  };
}
