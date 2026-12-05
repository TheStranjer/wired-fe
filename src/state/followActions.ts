/**
 * What reaches a follows window's buffer (decision 13, WFE-460): the pages its
 * loader fetched. The instance sends each page newest first and every further
 * page is older, so a page joins above what is there, turned over; an account
 * already listed stays where it is. An action naming a closed window changes
 * nothing.
 */

import { putBuffer } from './appReducer';
import type { AppState } from './appState';
import type { FollowData, FollowPage } from './followItem';

/** The pages one fetch brought a follows window. */
export type FollowAction = {
  readonly type: 'followPages';
  readonly windowId: string;
  readonly pages: readonly FollowPage[];
};

/** A window that has taken no page. */
const NO_FOLLOWS: FollowData = { accounts: [], hiddenHandle: null };

/** {@link data} with the older {@link page} above it. */
function withOlderPage(data: FollowData, page: FollowPage): FollowData {
  const listed = new Set(data.accounts.map((account) => account.id));
  const older = page.accounts.filter((account) => !listed.has(account.id)).reverse();
  return {
    accounts: [...older, ...data.accounts],
    hiddenHandle: page.hiddenHandle ?? data.hiddenHandle,
  };
}

/** The window {@link action} names takes its pages. */
export function applyFollowAction(state: AppState, action: FollowAction): AppState {
  const before = state.buffers.get(action.windowId);
  if (before === undefined) {
    return state;
  }
  const follows = action.pages.reduce(withOlderPage, before.follows ?? NO_FOLLOWS);
  return { ...state, buffers: putBuffer(state.buffers, action.windowId, { ...before, follows }) };
}
