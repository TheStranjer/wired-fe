/**
 * The loaders of an engagement window (WFE-458), through the shared page loader
 * (`usePages`, src/views/usePagedBuffer): favourites and boosts page older by
 * the `Link` header's cursor; reactions are one page with nothing after it.
 */

import { favouritedBy, rebloggedBy, statusReactions } from '../../api/endpoints/statusEngagement';
import type { ReactionAccounts } from '../../api/schemas/reactionAccounts';
import { ok } from '../../lib/result';
import type { FollowPage } from '../../state/followItem';
import type { FetchPageOf } from '../../views/pagedFetch';
import { usePages } from '../../views/usePagedBuffer';

/** How many accounts one page asks for. */
const ENGAGEMENT_PAGE_SIZE = 40;

/** The fetch of one page of the accounts that engaged with status {@link id}. */
function accountsFetch(id: string, tab: 'favourites' | 'boosts'): FetchPageOf<FollowPage> {
  const list = tab === 'favourites' ? favouritedBy : rebloggedBy;
  return async (session, page, signal) => {
    const answer = await list(session, id, page, signal);
    if (!answer.ok) {
      return answer;
    }
    const { items, links } = answer.value;
    return ok({ items: [{ accounts: items, hiddenHandle: null }], links });
  };
}

/** The reactions on status {@link id} as the only page there is. */
function reactionsFetch(id: string): FetchPageOf<ReactionAccounts> {
  return async (session, _page, signal) => {
    const answer = await statusReactions(session, id, signal);
    return answer.ok ? ok({ items: answer.value, links: { next: null, prev: null } }) : answer;
  };
}

/** Keep window {@link windowId} filled with who favourited or boosted status {@link id}. */
export function useEngagementAccounts(
  windowId: string,
  id: string,
  tab: 'favourites' | 'boosts',
): void {
  usePages(windowId, {
    fetchPage: accountsFetch(id, tab),
    deliver: (pages, _where, at) => ({ type: 'followPages', windowId: at, pages }),
    pageSize: ENGAGEMENT_PAGE_SIZE,
  });
}

/** Fill window {@link windowId} with the reactions on status {@link id}. */
export function useEngagementReactions(windowId: string, id: string): void {
  usePages(windowId, {
    fetchPage: reactionsFetch(id),
    deliver: (reactions, _where, at) => ({ type: 'reactionAccounts', windowId: at, reactions }),
    pageSize: ENGAGEMENT_PAGE_SIZE,
  });
}
