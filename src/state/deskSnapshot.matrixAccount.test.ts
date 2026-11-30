/**
 * Tests that a Matrix account window is not part of the saved desk (WFE-356):
 * it answers one link, so a restored one would be a screen nobody asked for.
 */
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { DeskSnapshotSchema } from './deskSchema';
import { toSnapshot } from './deskSnapshot';
import { matrixAccountWindowOpen } from './matrixAccountWindow';
import { appReducer } from './reducer';
import { ACCOUNT, ROOM_WINDOW, roomDesk } from '../test/roomWindow';
import { type Desktop, shownPanes } from '../windows/desktopPanes';
import { windowId } from '../windows/model';

/** The ids of the windows {@link desktop} shows in its panes. */
function paneIds(desktop: Desktop): readonly string[] {
  return shownPanes(desktop).map((pane) => pane.windowId);
}

describe('the desk snapshot of a Matrix account window', () => {
  it('leaves out the window and its pane, and keeps the rest', () => {
    const open = matrixAccountWindowOpen(ACCOUNT.key, {
      action: 'org.matrix.profile',
      deviceId: null,
    });
    const id = windowId(open.ref);
    const desk = appReducer(roomDesk(), { type: 'openPlaced', action: open, placement: 'vsplit' });

    const snapshot = toSnapshot(desk, 1000);
    const savedIds = snapshot.windows.map((win) => win.id);
    const shownIds = snapshot.layout.desktops.flatMap((desktop) => paneIds(desktop));

    expect(desk.windows.windows.map((win) => win.id)).toContain(id);
    expect(savedIds).not.toContain(id);
    expect(savedIds).toContain(ROOM_WINDOW);
    expect(shownIds).not.toContain(id);
    expect(v.safeParse(DeskSnapshotSchema, snapshot).success).toBe(true);
  });
});
