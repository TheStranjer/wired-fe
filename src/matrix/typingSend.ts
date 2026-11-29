/**
 * Sends one typing notification as an account (WFE-376): the session comes
 * from the account's Matrix identity at the moment of the call, and a
 * notification for an account that has none (signed out) goes nowhere. It
 * never waits and never fails loudly: a lost typing notice is not worth a line.
 */
import { matrixSessionFor } from './session';
import type { TypingTarget } from './typingNotifier';
import { setTyping } from '../api/matrix/typing';
import type { RefreshDeps } from '../state/refreshSession';

/** Tells {@link target}'s room that its account's user is typing ({@link typing} true) or stopped. */
export function sendTyping(deps: RefreshDeps, target: TypingTarget, typing: boolean): void {
  const session = matrixSessionFor(deps, target.accountKey);
  if (session !== null) {
    void setTyping(session, { roomId: target.roomId, userId: session.userId, typing });
  }
}
