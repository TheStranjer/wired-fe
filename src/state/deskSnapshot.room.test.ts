/**
 * Tests that room and room-list windows are part of the saved desk (WFE-382,
 * decision 17): a round trip through JSON keeps the window, its id, its title
 * (the room's name at save time), its ref, its display overrides and the pane
 * showing it; a window of an account that is signed out or has no Matrix is
 * dropped with its pane; the saved desk parses.
 */
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { DeskSnapshotSchema } from './deskSchema';
import { fromSnapshot, toSnapshot } from './deskSnapshot';
import { appReducer } from './reducer';
import { openRoomsList, roomsWindowOpen } from './roomsWindow';
import type { StoredAccount } from '../accounts/accountStore';
import { MEMBERS_WINDOW, membersDesk } from '../test/roomMembersDesk';
import { ACCOUNT, ROOM_ID, ROOM_WINDOW, roomDesk } from '../test/roomWindow';
import { type Desktop, shownPanes } from '../windows/desktopPanes';
import { windowId } from '../windows/model';

/** The account without any Matrix field, as one stored before Matrix existed. */
const BARE: StoredAccount = {
  key: ACCOUNT.key,
  origin: ACCOUNT.origin,
  accountId: ACCOUNT.accountId,
  handle: ACCOUNT.handle,
  token: 'never-logged',
  refreshToken: null,
  expiresAt: null,
};

const ROOMS_WINDOW = windowId(roomsWindowOpen(ACCOUNT.key).ref);

/** The desk with the room window, retitled to the room's name, and the room list open too. */
function desk(): ReturnType<typeof roomDesk> {
  const named = appReducer(roomDesk(), {
    type: 'windows',
    action: { type: 'retitle', id: ROOM_WINDOW, title: 'the wired' },
  });
  return appReducer(named, openRoomsList(ACCOUNT.key));
}

/** The desk saved and read back, as JSON through the schema. */
function saved(): ReturnType<typeof toSnapshot> {
  return v.parse(DeskSnapshotSchema, JSON.parse(JSON.stringify(toSnapshot(desk(), 1000))));
}

/** The ids of the windows the desktops of {@link layout} show. */
function paneIds(layout: { readonly desktops: readonly Desktop[] }): readonly string[] {
  return layout.desktops.flatMap((desktop) => shownPanes(desktop).map((pane) => pane.windowId));
}

/** The ids of the windows the restored desk's desktops show. */
function shownIds(accounts: readonly StoredAccount[]): readonly string[] {
  return paneIds(fromSnapshot(saved(), accounts).layout);
}

describe('the desk snapshot of Matrix windows', () => {
  it('saves both windows with the room name as the title', () => {
    const windows = toSnapshot(desk(), 1000).windows;

    expect(windows.map(({ id, title }) => [id, title])).toStrictEqual(
      expect.arrayContaining([
        [ROOM_WINDOW, 'the wired'],
        [ROOMS_WINDOW, 'rooms'],
      ]),
    );
  });

  it('leaves out the members window of a room too', () => {
    const snapshot = toSnapshot(membersDesk(), 1000);

    expect(snapshot.windows.map((win) => win.id)).not.toContain(MEMBERS_WINDOW);
    expect(paneIds(snapshot.layout)).not.toContain(MEMBERS_WINDOW);
    expect(v.safeParse(DeskSnapshotSchema, snapshot).success).toBe(true);
  });

  it('still parses as a saved desk', () => {
    expect(v.safeParse(DeskSnapshotSchema, toSnapshot(desk(), 1000)).success).toBe(true);
  });

  it('restores the windows, their refs and their panes for the signed-in account', () => {
    const restored = fromSnapshot(saved(), [ACCOUNT]);

    expect(restored.windows.windows.find((win) => win.id === ROOM_WINDOW)).toMatchObject({
      title: 'the wired',
      ref: { kind: 'room', accountKey: ACCOUNT.key, target: ROOM_ID },
    });
    expect(restored.windows.windows.map((win) => win.id)).toContain(ROOMS_WINDOW);
    expect(shownIds([ACCOUNT])).toStrictEqual(expect.arrayContaining([ROOM_WINDOW, ROOMS_WINDOW]));
  });

  it.each<[string, readonly StoredAccount[]]>([
    ['is not signed in', []],
    ['has no Matrix', [{ ...BARE, matrix: null }]],
    ['has never been asked for Matrix', [BARE]],
  ])('drops both windows and their panes when the account %s', (_name, accounts) => {
    const restored = fromSnapshot(saved(), accounts);
    const ids = restored.windows.windows.map((win) => win.id);

    expect(ids).not.toContain(ROOM_WINDOW);
    expect(ids).not.toContain(ROOMS_WINDOW);
    expect(shownIds(accounts)).not.toContain(ROOM_WINDOW);
    expect(shownIds(accounts)).not.toContain(ROOMS_WINDOW);
  });
});
