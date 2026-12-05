/**
 * Filters windows (WFE-457): the transition that opens one account's keyword
 * filters. There is one per account, and its title always names the account in
 * full (`filters · @me@host`).
 */

import { accountWindowRef } from './accountWindow';
import type { OpenAction } from './placement';
import type { StoredAccount } from '../accounts/accountStore';
import { t } from '../i18n/translate';

/** The window-list transition that opens {@link account}'s filters window. */
export function filtersWindowOpen(account: StoredAccount): OpenAction {
  return {
    type: 'open',
    ref: accountWindowRef('filters', account),
    title: t('state.filters_title', { handle: account.handle }),
  };
}
