/**
 * The reaction sender a command-test context hands out (WFE-411): the plain
 * send of `toggleReaction` through the account's fake session, which is what
 * the app's sender does in a room that is not encrypted. The encrypted path
 * is tested where it lives, in src/matrix/sendReaction. The test-support layer
 * may not import src/matrix.
 */
import { fakeMatrixSession } from './fakeMatrixSession';
import { describeApiError } from '../api/errors';
import { toggleReaction } from '../api/matrix/reactions';
import type { ReactionSender } from '../commands/reactionTypes';
import type { AppState } from '../state/appState';

/** A {@link ReactionSender} over the accounts of {@link state}. */
export function fakeReactionSender(state: AppState): ReactionSender {
  return async (accountKey, toggle) => {
    const session = fakeMatrixSession(state, accountKey);
    if (session === null) {
      return 'no session';
    }
    const done = await toggleReaction(session, toggle);
    return done.ok ? null : describeApiError(done.error);
  };
}
