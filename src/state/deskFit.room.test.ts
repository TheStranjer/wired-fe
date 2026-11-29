/**
 * Tests that the size guard of the synced desk (WFE-382) treats room and
 * room-list windows like any other: one no pane shows is left out of the
 * synced copy when the desk is over budget, one a pane shows stays.
 */
import { describe, expect, it } from 'vitest';

import { fitSnapshot, snapshotBytes } from './deskFit';
import { toSyncSnapshot } from './deskSync';
import { ROOM_WINDOW, roomDesk } from '../test/roomWindow';
import { shownPanes } from '../windows/desktopPanes';

/** The synced snapshot of the room desk with the window of every pane closed from the layout, the room window left hidden. */
function hiddenRoom(): ReturnType<typeof toSyncSnapshot> {
  const snapshot = toSyncSnapshot(roomDesk(), 1);
  const desktops = snapshot.layout.desktops.map((desktop) => ({
    ...desktop,
    tree: null,
    focusedPaneId: null,
  }));
  return { ...snapshot, layout: { ...snapshot.layout, desktops } };
}

describe('fitting a desk with a room window', () => {
  it('keeps the window a pane shows', () => {
    const snapshot = toSyncSnapshot(roomDesk(), 1);
    const fit = fitSnapshot(snapshot, snapshotBytes(snapshot));

    expect(fit).toMatchObject({ ok: true, dropped: [] });
  });

  it('leaves out a room window no pane shows when over budget', () => {
    const snapshot = hiddenRoom();
    const fit = fitSnapshot(snapshot, snapshotBytes(snapshot) - 1);

    expect(snapshot.layout.desktops.flatMap((desktop) => shownPanes(desktop))).toHaveLength(0);
    expect(snapshot.windows.map((win) => win.id)).toContain(ROOM_WINDOW);
    expect(fit.ok).toBe(true);
    expect(JSON.stringify(fit)).not.toContain(ROOM_WINDOW);
  });
});
