/**
 * The tab a profile window keeps of its own: it belongs to the window, so it
 * survives reloads and desk sync (decision 17). A window without one shows
 * its posts.
 */

import type { WindowState, WindowsState } from './model';
import type { ProfileTab } from '../lib/profileTab';

/**
 * Give the window with {@link id} the tab {@link tab}. No tab asked, an id no
 * window has, or the tab it already has, leaves the state as it was.
 */
export function setTab(state: WindowsState, id: string, tab: ProfileTab | undefined): WindowsState {
  const target = state.windows.find((win) => win.id === id);
  if (tab === undefined || target === undefined || (target.tab ?? 'posts') === tab) {
    return state;
  }
  const windows = state.windows.map((win): WindowState => (win.id === id ? { ...win, tab } : win));
  return { ...state, windows };
}
