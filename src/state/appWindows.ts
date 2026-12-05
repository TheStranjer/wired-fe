/**
 * The window and layout transitions of the core reducer (./appState): a window
 * action brings the buffers back in line with the list, a layout action lets
 * the active window follow focus; each answers the state it was handed when the
 * action changes nothing.
 */

import { syncBuffers } from './appReducer';
import type { AppState } from './appState';
import { applyLayoutAction, applyWindowsAction } from './layoutSync';
import type { LayoutAction } from '../windows/layoutAction';
import type { WindowsAction } from '../windows/reducer';

/** A window action, with the buffers brought back in line with the list. */
export function applyWindows(state: AppState, action: WindowsAction): AppState {
  const { windows, layout } = applyWindowsAction(state, action);
  const buffers = syncBuffers(windows.windows, state.buffers);
  if (windows === state.windows && layout === state.layout && buffers === state.buffers) {
    return state;
  }
  return { ...state, windows, layout, buffers };
}

/** A layout action: the desktops moved along, the active window following focus. */
export function applyLayout(state: AppState, action: LayoutAction): AppState {
  const { windows, layout } = applyLayoutAction(state, action);
  return windows === state.windows && layout === state.layout
    ? state
    : { ...state, windows, layout };
}
