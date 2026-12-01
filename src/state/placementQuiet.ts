/**
 * Quiet placement (decision 13): opens a window the reader did not ask for,
 * such as an automatic offer, without moving focus. The window is placed as
 * {@link openPlaced} would place it, but the pane that had focus keeps it, the
 * active window stays, and a window that is already open is left alone. Pure.
 */

import type { SyncSlice } from './layoutSync';
import { type OpenAction, type Placement, openPlaced } from './placement';
import { withHistory } from '../windows/desktopPanes';
import { activeDesktop, updateActive } from '../windows/desktops';
import { windowId, withActive } from '../windows/model';

/**
 * Opens the window {@link action} names where {@link placement} says and hands
 * focus back to the pane that had it. `here` would replace what the reader is
 * looking at, so it opens as a float instead; a window already open changes
 * nothing.
 */
export function openPlacedQuiet(
  slice: SyncSlice,
  action: OpenAction,
  placement: Placement,
): SyncSlice {
  const id = windowId(action.ref);
  if (slice.windows.windows.some((win) => win.id === id)) {
    return slice;
  }
  const before = activeDesktop(slice.layout);
  const placed = openPlaced(slice, action, placement === 'here' ? 'float' : placement);
  if (before.focusedPaneId === null) {
    return placed;
  }
  const layout = updateActive(placed.layout, (desktop) =>
    withHistory({ ...desktop, focusedPaneId: before.focusedPaneId }, before.focusHistory ?? []),
  );
  return { windows: withActive(placed.windows, slice.windows.activeId), layout };
}
