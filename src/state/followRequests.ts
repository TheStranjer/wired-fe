/**
 * What became of follow requests: which were accepted or rejected this
 * session, so every notification and row showing one says so, and the pages
 * of pending ones a `requests` window holds. Pure, and never persisted.
 */

import { putBuffer } from './appReducer';
import type { AppState } from './appState';
import type { Account } from '../api/schemas/account';

/** How a request was answered. */
export type FollowOutcome = 'accepted' | 'rejected';

/** The answered requests, keyed by the answering account and the asking account's id. */
export type FollowOutcomes = ReadonlyMap<string, FollowOutcome>;

/** The two things that happen to follow requests. */
export type FollowRequestAction =
  | {
      readonly type: 'followRequestAnswered';
      readonly accountKey: string;
      readonly accountId: string;
      readonly outcome: FollowOutcome;
    }
  | {
      readonly type: 'followRequestsPage';
      readonly windowId: string;
      readonly accountKey: string | null;
      readonly accounts: readonly Account[];
    };

/** The key of one request in {@link FollowOutcomes}. */
function outcomeKey(accountKey: string | null, accountId: string): string {
  return `${accountKey ?? ''} ${accountId}`;
}

/** What {@link accountKey} did with the request of {@link accountId}; null while unanswered. */
export function followOutcome(
  state: AppState,
  accountKey: string | null,
  accountId: string,
): FollowOutcome | null {
  return state.followRequests.get(outcomeKey(accountKey, accountId)) ?? null;
}

/** Whether this action is one of the follow requests'. */
export function isFollowRequestAction(action: {
  readonly type: string;
}): action is FollowRequestAction {
  return action.type === 'followRequestAnswered' || action.type === 'followRequestsPage';
}

/** {@link outcomes} without those the server lists as pending again. */
function stillAnswered(
  outcomes: FollowOutcomes,
  accountKey: string | null,
  pending: readonly Account[],
): FollowOutcomes {
  const next = new Map(outcomes);
  for (const account of pending) {
    next.delete(outcomeKey(accountKey, account.id));
  }
  return next.size === outcomes.size ? outcomes : next;
}

/** A page of pending requests joining its window's list, each account once. */
function withPage(
  state: AppState,
  action: Extract<FollowRequestAction, { readonly type: 'followRequestsPage' }>,
): AppState {
  const buffer = state.buffers.get(action.windowId);
  if (buffer === undefined) {
    return state;
  }
  const held = buffer.accounts ?? [];
  const known = new Set(held.map((account) => account.id));
  const accounts = [...held, ...action.accounts.filter((account) => !known.has(account.id))];
  return {
    ...state,
    buffers: putBuffer(state.buffers, action.windowId, { ...buffer, accounts }),
    followRequests: stillAnswered(state.followRequests, action.accountKey, action.accounts),
  };
}

/** Move the app state along by one follow request action. */
export function followRequestReducer(state: AppState, action: FollowRequestAction): AppState {
  if (action.type === 'followRequestsPage') {
    return withPage(state, action);
  }
  const key = outcomeKey(action.accountKey, action.accountId);
  const followRequests = new Map(state.followRequests).set(key, action.outcome);
  return { ...state, followRequests };
}
