/**
 * The body of `/requests`: open an account's follow requests window, the
 * active account's, or the one `/as` names. `--in` places it.
 */

import { placedRun } from './openWindowRun';
import { NOT_LOGGED_IN, OK } from './outcome';
import type { CommandContext, CommandOutcome } from './types';
import { requestsWindowOpen } from '../state/requestsWindow';
import { accountByKey } from '../state/selectors';

/** Open the follow requests of the account under {@link asKey}, else the active one. */
export async function requestsRun(
  args: string,
  context: CommandContext,
  asKey?: string,
): Promise<CommandOutcome> {
  return await placedRun(async (_rest, placed) => {
    const { state } = placed;
    const account = accountByKey(state, asKey ?? state.activeAccountKey);
    if (account === null) {
      return await Promise.resolve(NOT_LOGGED_IN);
    }
    placed.dispatchWindows(requestsWindowOpen(account, state.activeAccountKey));
    return OK;
  })(args, context);
}
