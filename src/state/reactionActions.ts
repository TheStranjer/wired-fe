/**
 * What reaches an engagement window's Reactions tab (WFE-458): the one answer
 * of the unpaged reactions list, which replaces whatever the buffer held. An
 * action naming a closed window changes nothing.
 */

import { putBuffer } from './appReducer';
import type { AppState } from './appState';
import type { ReactionAccounts } from '../api/schemas/reactionAccounts';

/** The reactions one fetch brought an engagement window. */
export type ReactionAccountsAction = {
  readonly type: 'reactionAccounts';
  readonly windowId: string;
  readonly reactions: readonly ReactionAccounts[];
};

/** The window {@link action} names takes its reactions. */
export function applyReactionAccounts(state: AppState, action: ReactionAccountsAction): AppState {
  const before = state.buffers.get(action.windowId);
  if (before === undefined) {
    return state;
  }
  const next = { ...before, reactionAccounts: action.reactions };
  return { ...state, buffers: putBuffer(state.buffers, action.windowId, next) };
}
