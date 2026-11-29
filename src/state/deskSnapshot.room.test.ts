/**
 * Tests that room windows (WFE-367) are not part of the saved desk yet: the
 * snapshot leaves out the window and the pane showing it, so a saved desk
 * always parses.
 */
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { DeskSnapshotSchema } from './deskSchema';
import { toSnapshot } from './deskSnapshot';
import { MEMBERS_WINDOW, membersDesk } from '../test/roomMembersDesk';
import { ROOM_WINDOW, roomDesk } from '../test/roomWindow';
import { shownPanes } from '../windows/desktopPanes';

/** The ids of the windows one saved desktop shows. */
function shownIds(desktop: Parameters<typeof shownPanes>[0]): readonly string[] {
  return shownPanes(desktop).map((pane) => pane.windowId);
}

describe('the desk snapshot of a room window', () => {
  it('leaves the window and its pane out', () => {
    const snapshot = toSnapshot(roomDesk(), 1000);

    const shown = snapshot.layout.desktops.flatMap(shownIds);

    expect(snapshot.windows.map((win) => win.id)).not.toContain(ROOM_WINDOW);
    expect(shown).not.toContain(ROOM_WINDOW);
  });

  it('leaves out the members window of a room too', () => {
    const snapshot = toSnapshot(membersDesk(), 1000);

    const shown = snapshot.layout.desktops.flatMap(shownIds);

    expect(snapshot.windows.map((win) => win.id)).not.toContain(MEMBERS_WINDOW);
    expect(shown).not.toContain(MEMBERS_WINDOW);
    expect(v.safeParse(DeskSnapshotSchema, snapshot).success).toBe(true);
  });

  it('still parses as a saved desk', () => {
    expect(v.safeParse(DeskSnapshotSchema, toSnapshot(roomDesk(), 1000)).success).toBe(true);
  });
});
