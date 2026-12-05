/**
 * The actions of the core reducer (./appState): what moves the window list,
 * the layout, the accounts, the keyboard's mode and the settings. Kept apart
 * from the state they move; the print action is ./appPrint's.
 */

import type { PrintAction } from './appPrint';
import type { InputModeState } from './appState';
import type { Settings } from './settings';
import type { StoredAccount } from '../accounts/accountStore';
import type { InstanceProfile } from '../capabilities/detect';
import type { LayoutAction } from '../windows/layoutAction';
import type { WindowsAction } from '../windows/reducer';

/** One thing that can happen to the application as a whole. */
export type CoreAction =
  | { readonly type: 'windows'; readonly action: WindowsAction }
  | { readonly type: 'layout'; readonly action: LayoutAction }
  | PrintAction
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
