/**
 * The window of an account's recovery (WFE-392, decision 13, docs/MATRIX.md):
 * `{ kind: 'recovery', accountKey, target: null }`, one per account, titled
 * `recovery`. Built here in the pure state layer so the app that offers it, the
 * `/recovery` command and the window that shows it share it without importing
 * each other (AGENTS.md "Layout").
 */

import type { OpenAction } from './placement';

/** The window-list transition that opens {@link accountKey}'s recovery window. */
export function recoveryWindowOpen(accountKey: string): OpenAction {
  return {
    type: 'open',
    ref: { kind: 'recovery', accountKey, target: null },
    title: 'recovery',
  };
}
