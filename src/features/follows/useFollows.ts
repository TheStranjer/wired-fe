/**
 * The loader of one follows window (decision 13, WFE-460): its list's pages
 * through the shared page loader (`usePages`, src/views/usePagedBuffer), so they page
 * older, abort and report like any scrollback. The list is hidden when the
 * instance refuses it, or when its first page is empty although the account's
 * counter says otherwise; only then, or for an empty list, is the account read.
 */

import { fullHandle } from '../../accounts/handle';
import {
  type AccountList,
  accountFollowers,
  accountFollowing,
} from '../../api/endpoints/accountLists';
import { getAccount } from '../../api/endpoints/accountRead';
import type { ApiError } from '../../api/errors';
import type { Page } from '../../api/page';
import type { ApiSession } from '../../api/session';
import type { FollowList } from '../../lib/followList';
import { type Result, ok } from '../../lib/result';
import type { FollowPage } from '../../state/followItem';
import type { FetchPageOf } from '../../views/pagedFetch';
import { usePages } from '../../views/usePagedBuffer';

/** How many accounts one page asks for. */
const FOLLOWS_PAGE_SIZE = 40;

/** Which list of which account. */
type Query = { readonly id: string; readonly which: FollowList };

/** What a first page with nothing in it means: nobody, or a hidden list. */
async function emptyPage(
  query: Query,
  answer: AccountList,
  context: { readonly session: ApiSession; readonly signal: AbortSignal },
): Promise<Result<Page<FollowPage>, ApiError>> {
  const { session, signal } = context;
  const owner = await getAccount(session, query.id, signal);
  if (!owner.ok) {
    return owner;
  }
  const { followers_count: followers, following_count: following } = owner.value;
  const count = query.which === 'followers' ? followers : following;
  const hidden = answer === 'hidden' || count > 0;
  const hiddenHandle = hidden ? fullHandle(owner.value, session.origin) : null;
  const links = answer === 'hidden' ? { next: null, prev: null } : answer.links;
  return ok({ items: [{ accounts: [], hiddenHandle }], links });
}

/** The fetch of one page of {@link query}'s list, as the page loader asks for it. */
function followFetch(query: Query): FetchPageOf<FollowPage> {
  const list = query.which === 'followers' ? accountFollowers : accountFollowing;
  return async (session, page, signal) => {
    const answer = await list(session, query.id, page, signal);
    if (!answer.ok) {
      return answer;
    }
    const { value } = answer;
    const first = page?.cursor === undefined;
    if (value === 'hidden' || (first && value.items.length === 0)) {
      return await emptyPage(query, value, { session, signal });
    }
    return ok({ items: [{ accounts: value.items, hiddenHandle: null }], links: value.links });
  };
}

/** Keep the follows window {@link windowId} filled with {@link which} list of account {@link id}. */
export function useFollows(windowId: string, id: string, which: FollowList): void {
  usePages(windowId, {
    fetchPage: followFetch({ id, which }),
    deliver: (pages, _where, at) => ({ type: 'followPages', windowId: at, pages }),
    pageSize: FOLLOWS_PAGE_SIZE,
  });
}
