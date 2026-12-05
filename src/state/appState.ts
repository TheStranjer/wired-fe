/**
 * The whole application as one immutable value, and the reducer that moves it
 * (AGENTS.md "Layout": src/state is the pure app state). Windows and their
 * scrollbacks, the accounts, what their instances turned out to be, the
 * keyboard's mode and the settings sit in one place so a command, a hotkey and
 * a click ask for one transition. Every case returns the state it was handed
 * when the action changes nothing; the pieces live in ./appReducer and the
 * state's shape in ./appModel.
 */

import { withoutLonelyPick } from './accountPick';
import type { AppState, InputModeState } from './appModel';
import { withPrintedAlert } from './appPrint';
import {
  clearedBuffers,
  mergedSettings,
  putProfile,
  replacing,
  syncBuffers,
  withAccounts,
  withExpired,
} from './appReducer';
import type { Buffer } from './buffer';
import type { CoreAction } from './coreActions';
import type { ComposerFields, ComposerMedia } from './draft';
import { applyLayoutAction, applyWindowsAction } from './layoutSync';
import { DEFAULT_SETTINGS, type Settings } from './settings';
import { dropSignedOut } from './signedOut';
import { INITIAL_SYNC } from './syncStatus';
import type { Account } from '../api/schemas/account';
import type { InstanceProfile } from '../capabilities/detect';
import { initialDesktops } from '../windows/desktops';
import type { LayoutAction } from '../windows/layoutAction';
import { STATUS_WINDOW_ID, initialWindowsState } from '../windows/model';
import type { WindowsAction } from '../windows/reducer';

export type { AppState, InputModeState } from './appModel';
export { printAction, type PrintAction } from './appPrint';
export type { CoreAction } from './coreActions';

/** The starting state: window 1, nobody signed in, insert mode, default settings. */
export function initialAppState(settings: Settings = DEFAULT_SETTINGS): AppState {
  const windows = initialWindowsState();
  return {
    windows,
    layout: initialDesktops(STATUS_WINDOW_ID),
    buffers: syncBuffers(windows.windows, new Map<string, Buffer>()),
    accounts: [],
    activeAccountKey: null,
    expired: new Set<string>(),
    anonRefused: new Set<string>(),
    profiles: new Map<string, InstanceProfile>(),
    savedProfiles: new Map<string, Account>(),
    composers: new Map<string, ComposerFields>(),
    composerMedia: new Map<string, readonly ComposerMedia[]>(),
    tabAttended: true,
    mode: 'insert',
    settings,
    sync: INITIAL_SYNC,
    seq: 0,
    alerts: [],
    accountPick: null,
    startMenu: false,
    languageMenu: false,
    followRequests: new Map(),
  };
}

/** Move the app state along by one action; the same state when nothing changes. */
export function coreReducer(state: AppState, action: CoreAction): AppState {
  switch (action.type) {
    case 'windows':
      return applyWindows(state, action.action);
    case 'layout':
      return applyLayout(state, action.action);
    case 'print':
      return withPrintedAlert(state, action);
    case 'clear':
      return applyClear(state, action.windowId);
    case 'accounts':
      return withoutLonelyPick(
        dropSignedOut(state, withAccounts(state, action.accounts, action.activeKey)),
      );
    case 'accountExpired':
      return { ...state, expired: withExpired(state.expired, action.accountKey) };
    case 'profile':
      return replacing(state, 'profiles', putProfile(state.profiles, action.profile));
    case 'mode':
      return applyMode(state, action.mode);
    case 'settings':
      return replacing(state, 'settings', mergedSettings(state.settings, action.settings));
  }
}

/** A window action, with the buffers brought back in line with the list. */
function applyWindows(state: AppState, action: WindowsAction): AppState {
  const { windows, layout } = applyWindowsAction(state, action);
  const buffers = syncBuffers(windows.windows, state.buffers);
  if (windows === state.windows && layout === state.layout && buffers === state.buffers) {
    return state;
  }
  return { ...state, windows, layout, buffers };
}

/** A layout action: the desktops moved along, the active window following focus. */
function applyLayout(state: AppState, action: LayoutAction): AppState {
  const { windows, layout } = applyLayoutAction(state, action);
  return windows === state.windows && layout === state.layout
    ? state
    : { ...state, windows, layout };
}

/** Everything a window shows, wiped from its scrollback; `/clear` and Ctrl+L. */
function applyClear(state: AppState, windowId: string): AppState {
  return replacing(state, 'buffers', clearedBuffers(state.buffers, windowId));
}

/** The mode the keyboard is in. */
function applyMode(state: AppState, mode: InputModeState): AppState {
  return state.mode === mode ? state : { ...state, mode };
}
