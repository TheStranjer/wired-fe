/**
 * The filter a notifications window keeps of its own: it belongs to the
 * window, so it survives reloads and desk sync (decision 17). A window without
 * one shows everything.
 */

import type { WindowState, WindowsState } from './model';
import type { NotificationFilter } from '../lib/notificationFilter';

/**
 * Give the window with {@link id} the filter {@link filter}. An id no window
 * has, or the filter it already has, leaves the state as it was.
 */
export function setFilter(
  state: WindowsState,
  id: string,
  filter: NotificationFilter,
): WindowsState {
  const target = state.windows.find((win) => win.id === id);
  if (target === undefined || (target.filter ?? 'all') === filter) {
    return state;
  }
  const windows = state.windows.map((win): WindowState =>
    win.id === id ? { ...win, filter } : win,
  );
  return { ...state, windows };
}
