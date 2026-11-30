/**
 * The `devices` window kind's state side (WFE-402, decision 13, docs/MATRIX.md):
 * the sessions of one Matrix account, `{ kind: 'devices', accountKey, target:
 * <the account key> }`, one per account. Built here in the pure state layer so
 * `/devices`, the account-management route and the window share it without
 * importing each other (AGENTS.md "Layout").
 */

import type { OpenAction } from './placement';

/** The window-list transition that opens the sessions list of {@link accountKey}. */
export function devicesWindowOpen(accountKey: string): OpenAction {
  return {
    type: 'open',
    ref: { kind: 'devices', accountKey, target: accountKey },
    title: 'devices',
  };
}
