/**
 * The Favourites and Boosts lists of an engagement window (WFE-458): accounts,
 * oldest at the top, paging older like any buffer.
 */

import type { JSX } from 'react';

import { EngagementLog } from './EngagementLog';
import { useEngagementAccounts } from './useEngagement';
import { bufferFor } from '../../state/selectors';
import { useAppState } from '../../state/StateContext';
import { useAccountRows } from '../../views/accountRows';

/** Props of {@link AccountList}. */
type ListProps = {
  readonly windowId: string;
  /** The status id. */
  readonly target: string;
  readonly title: string;
  readonly tab: 'favourites' | 'boosts';
};

/** One paged list of the accounts that favourited or boosted the post. */
export function AccountList(props: ListProps): JSX.Element {
  const { windowId, target, title, tab } = props;
  useEngagementAccounts(windowId, target, tab);
  const accounts = bufferFor(useAppState(), windowId).follows?.accounts;
  const rows = useAccountRows(windowId, accounts ?? []);
  return (
    <EngagementLog
      empty={accounts?.length === 0 ? `features.engagement.no_${tab}` : null}
      rows={rows}
      title={title}
      windowId={windowId}
    />
  );
}
