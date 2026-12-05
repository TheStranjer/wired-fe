/**
 * Opening a private conversation's window (AGENTS.md "Windows, like IRC
 * buffers"): the one transition `/query` and the drafts window (WFE-465) ask
 * for. The window's target is the other side's handle as `/query` normalizes
 * it, so opening the same conversation twice finds the window that shows it.
 */

import type { WindowsAction } from '../windows/reducer';

/** The open variant of the window list's vocabulary, which this builds. */
type OpenAction = Extract<WindowsAction, { readonly type: 'open' }>;

/** The window-list transition that opens {@link accountKey}'s conversation with {@link handle}. */
export function dmWindowOpen(accountKey: string, handle: string): OpenAction {
  return {
    type: 'open',
    ref: { kind: 'dm', accountKey, target: handle },
    title: `dm/${handle}`,
  };
}
