/**
 * `/whois @user:server` (WFE-379, decision 6): the Matrix branch of the
 * command, for an argument that is a Matrix user id and not a fedi handle. It
 * opens the profile window of that user for the account the active window
 * acts as, which needs the `matrix` capability, and notes the room the active
 * window is about, if it is a room or its members, so the window can offer
 * the actions that room allows.
 */

import { NOT_LOGGED_IN, OK, fail } from './outcome';
import type { CommandContext, CommandOutcome } from './types';
import { requireFeature } from '../capabilities/requireFeature';
import { matrixWhoisOpen } from '../state/matrixWhois';
import { roomOfWindow } from '../state/roomMembersWindow';
import { accountByKey, windowAccountKey } from '../state/selectors';
import { activeWindow } from '../windows/model';

/** Open the whois window of the Matrix user {@link userId}, or say why it cannot be opened. */
export function matrixWhois(userId: string, context: CommandContext): CommandOutcome {
  const active = activeWindow(context.windows);
  const account = accountByKey(context.state, windowAccountKey(context.state, active.id));
  if (account === null) {
    return NOT_LOGGED_IN;
  }
  const gate = requireFeature(context, account.key, 'matrix');
  if (!gate.ok) {
    return fail(gate.error);
  }
  const focused = roomOfWindow(active);
  const roomId = focused?.accountKey === account.key ? focused.roomId : null;
  context.dispatchWindows(matrixWhoisOpen(account.key, { userId, roomId }));
  return OK;
}
