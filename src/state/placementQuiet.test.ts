/**
 * Tests for quiet placement (decision 13): an offer opens where its placement
 * says without moving focus or the active window; `here` becomes a float, a
 * window that is already open and an empty desktop are handled, and the focus
 * history of the desktop is the one it had.
 */
import { describe, expect, it } from 'vitest';

import type { SyncSlice } from './layoutSync';
import { A, slice as synced } from './layoutSyncFixtures';
import type { OpenAction } from './placement';
import { openPlacedQuiet } from './placementQuiet';
import { EMPTY_DESKTOP, shownPanes } from '../windows/desktopPanes';
import { activeDesktop, focusedWindowId, initialDesktops } from '../windows/desktops';
import { STATUS_WINDOW_ID, initialWindowsState, windowId } from '../windows/model';

/** The ask to open the recovery window. */
const OFFER: OpenAction = {
  type: 'open',
  ref: { kind: 'recovery', accountKey: 'a#1', target: null },
  title: 'recovery',
};

/** The id of the recovery window. */
const OFFER_ID = windowId(OFFER.ref);

/** A session with only the status window, shown and focused. */
const START: SyncSlice = {
  windows: initialWindowsState(),
  layout: initialDesktops(STATUS_WINDOW_ID),
};

/** The ids of the windows the active desktop shows. */
function shown(slice: SyncSlice): readonly string[] {
  return shownPanes(activeDesktop(slice.layout)).map((pane) => pane.windowId);
}

describe(openPlacedQuiet, () => {
  it('opens a float without taking focus', () => {
    const slice = openPlacedQuiet(START, OFFER, 'float');

    expect(activeDesktop(slice.layout).floats.map((float) => float.windowId)).toStrictEqual([
      OFFER_ID,
    ]);
    expect(focusedWindowId(slice.layout)).toBe(STATUS_WINDOW_ID);
    expect(slice.windows.activeId).toBe(STATUS_WINDOW_ID);
  });

  it('opens a split without taking focus', () => {
    const slice = openPlacedQuiet(START, OFFER, 'vsplit');

    expect(shown(slice)).toStrictEqual([STATUS_WINDOW_ID, OFFER_ID]);
    expect(focusedWindowId(slice.layout)).toBe(STATUS_WINDOW_ID);
  });

  it('opens a float instead of replacing the focused pane for here', () => {
    const slice = openPlacedQuiet(START, OFFER, 'here');

    expect(shown(slice)).toStrictEqual([STATUS_WINDOW_ID, OFFER_ID]);
    expect(activeDesktop(slice.layout).floats).toHaveLength(1);
    expect(focusedWindowId(slice.layout)).toBe(STATUS_WINDOW_ID);
  });

  it('opens a hidden window in the list only', () => {
    const slice = openPlacedQuiet(START, OFFER, 'hidden');

    expect(shown(slice)).toStrictEqual([STATUS_WINDOW_ID]);
    expect(slice.windows.windows.map((win) => win.id)).toContain(OFFER_ID);
  });

  it('leaves a window that is already open as it is', () => {
    const opened = openPlacedQuiet(START, OFFER, 'float');

    expect(openPlacedQuiet(opened, OFFER, 'float')).toBe(opened);
  });

  it('lets a window that opens on an empty desktop have focus, there being none to keep', () => {
    const layout = { desktops: [EMPTY_DESKTOP], active: 0, nextPaneSeq: 1 };
    const slice = openPlacedQuiet({ ...START, layout }, OFFER, 'float');

    expect(focusedWindowId(slice.layout)).toBe(OFFER_ID);
  });

  it('keeps the focus history the desktop had', () => {
    const before = synced(STATUS_WINDOW_ID, A);
    const after = openPlacedQuiet(before, OFFER, 'float');

    expect(activeDesktop(before.layout).focusHistory).toStrictEqual(['p1']);
    expect(activeDesktop(after.layout).focusHistory).toStrictEqual(['p1']);
    expect(focusedWindowId(after.layout)).toBe(A);
  });
});
