/**
 * The window that offers to verify this device (WFE-396, decision 13,
 * docs/MATRIX.md): `{ kind: 'verifyDevice', accountKey, target: null }`, one
 * per account, titled `verify this device`. Built here in the pure state layer
 * so the app that offers it, the `/verifysession` command and the window that
 * shows it share it without importing each other (AGENTS.md "Layout").
 */

import type { OpenAction } from './placement';

/** The window-list transition that opens {@link accountKey}'s verify-this-device window. */
export function verifyDeviceWindowOpen(accountKey: string): OpenAction {
  return {
    type: 'open',
    ref: { kind: 'verifyDevice', accountKey, target: null },
    title: 'verify this device',
  };
}
