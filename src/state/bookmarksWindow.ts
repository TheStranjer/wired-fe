/**
 * Bookmarks windows (WFE-464): the transition that opens one account's
 * bookmarks. There is one per account, and its title always names the account
 * in full (`bookmarks · @me@host`), since bookmarks are private to it.
 */

import { accountWindowRef } from './accountWindow';
import type { OpenAction } from './placement';
import type { StoredAccount } from '../accounts/accountStore';
import { t } from '../i18n/translate';

/** The window-list transition that opens {@link account}'s bookmarks window. */
export function bookmarksWindowOpen(account: StoredAccount): OpenAction {
  return {
    type: 'open',
    ref: accountWindowRef('bookmarks', account),
    title: t('state.bookmarks_title', { handle: account.handle }),
  };
}
