/**
 * The window of one device verification (WFE-399, decision 13, docs/MATRIX.md):
 * `{ kind: 'verification', accountKey, target: <session id> }`, one per
 * session, titled `verify <user>`. Built here in the pure state layer so the
 * app that opens it on an incoming request and the window that shows it share
 * it without importing each other (AGENTS.md "Layout").
 */

import type { OpenAction } from './placement';

/** The window-list transition that opens the verification {@link sessionId} of {@link accountKey} with {@link user}. */
export function verificationWindowOpen(
  accountKey: string,
  sessionId: string,
  user: string,
): OpenAction {
  return {
    type: 'open',
    ref: { kind: 'verification', accountKey, target: sessionId },
    title: `verify ${user}`,
  };
}
