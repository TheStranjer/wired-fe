/**
 * The actions of the core reducer (./appState): what moves the window list,
 * the layout, the accounts, the keyboard's mode and the settings, and the
 * builder of the print action. Kept apart from the state they move.
 */

import type { PrintLine } from './appPrint';
import type { InputModeState } from './appState';
import type { LineLevel } from './buffer';
import type { Settings } from './settings';
import type { StoredAccount } from '../accounts/accountStore';
import type { InstanceProfile } from '../capabilities/detect';
import type { LayoutAction } from '../windows/layoutAction';
import type { WindowsAction } from '../windows/reducer';

/** One thing that can happen to the application as a whole. */
export type CoreAction =
  | { readonly type: 'windows'; readonly action: WindowsAction }
  | { readonly type: 'layout'; readonly action: LayoutAction }
  | ({ readonly type: 'print' } & PrintLine)
  | { readonly type: 'clear'; readonly windowId: string }
  | {
      readonly type: 'accounts';
      readonly accounts: readonly StoredAccount[];
      readonly activeKey: string | null;
    }
  | { readonly type: 'accountExpired'; readonly accountKey: string }
  | { readonly type: 'profile'; readonly profile: InstanceProfile }
  | { readonly type: 'mode'; readonly mode: InputModeState }
  | { readonly type: 'settings'; readonly settings: Partial<Settings> };

/** The print action, named so its fields can be passed around as one. */
export type PrintAction = Extract<CoreAction, { readonly type: 'print' }>;

/** The action that prints a client line into a window (the active one for null), stamped now. */
export function printAction(windowId: string | null, level: LineLevel, text: string): PrintAction {
  return { type: 'print', windowId, date: new Date(), level, text };
}
