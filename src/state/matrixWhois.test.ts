/**
 * Tests for the Matrix whois's state side (WFE-379): which words are Matrix
 * user ids and not fedi handles, the window opened for one and the room it
 * remembers, the rooms shared with a user, their presence, and the actions
 * the focused room allows.
 */
import { describe, expect, it } from 'vitest';

import {
  isMatrixUserId,
  matrixWhoisOpen,
  parseWhoisTarget,
  presenceOf,
  roomWindowNumber,
  sharedRooms,
  whoisActions,
  whoisTargetOf,
} from './matrixWhois';
import { appReducer } from './reducer';
import { presenceAction } from '../test/roomMembersDesk';
import { ACCOUNT, ME, ROOM_ID, ROOM_WINDOW, roomDesk } from '../test/roomWindow';
import { BOB, OLD_ID, whoisDesk, withLobby, withUpgraded } from '../test/whoisDesk';

describe(isMatrixUserId, () => {
  it.each(['@bob:wired.example', '@bob:localhost:8448', '@b.o_b=1:[::1]:8448'])(
    'accepts %s',
    (word) => {
      expect(isMatrixUserId(word)).toBe(true);
    },
  );

  it.each(['@bob@wired.example', '@bob', 'bob:wired.example', '@:wired.example', '@bob:', ''])(
    'refuses %j',
    (word) => {
      expect(isMatrixUserId(word)).toBe(false);
    },
  );
});

describe('the whois window target', () => {
  it('holds the user id alone, or the user id and the focused room', () => {
    expect(matrixWhoisOpen(ACCOUNT.key, { userId: BOB, roomId: null })).toStrictEqual({
      type: 'open',
      ref: { kind: 'profile', accountKey: ACCOUNT.key, target: BOB },
      title: BOB,
    });
    expect(matrixWhoisOpen(ACCOUNT.key, { userId: BOB, roomId: ROOM_ID }).ref.target).toBe(
      `${BOB} ${ROOM_ID}`,
    );
  });

  it('reads back what it holds, and nothing of a fedi account id', () => {
    expect(parseWhoisTarget(BOB)).toStrictEqual({ userId: BOB, roomId: null });
    expect(parseWhoisTarget(`${BOB} ${ROOM_ID}`)).toStrictEqual({ userId: BOB, roomId: ROOM_ID });
    expect(parseWhoisTarget('109312')).toBeNull();
    expect(parseWhoisTarget('')).toBeNull();
  });
});

describe(sharedRooms, () => {
  it('lists the rooms the user has joined, by name', () => {
    expect(sharedRooms(whoisDesk(0), ACCOUNT.key, BOB)).toStrictEqual([
      { roomId: ROOM_ID, name: 'the wired' },
    ]);
  });

  it('sorts the rooms by name', () => {
    const state = withLobby(whoisDesk(0));

    expect(sharedRooms(state, ACCOUNT.key, BOB).map((room) => room.name)).toStrictEqual([
      'a lobby',
      'the wired',
    ]);
  });

  it('leaves out an upgraded room once the account has joined its replacement', () => {
    const state = withUpgraded(whoisDesk(0), ROOM_ID);

    expect(sharedRooms(state, ACCOUNT.key, BOB)).toStrictEqual([
      { roomId: ROOM_ID, name: 'the wired' },
    ]);
  });

  it('keeps an upgraded room whose replacement the account has not joined', () => {
    const state = withUpgraded(whoisDesk(0, 'leave'), '!next:wired.example');

    expect(sharedRooms(state, ACCOUNT.key, BOB)).toStrictEqual([
      { roomId: OLD_ID, name: 'the wired' },
    ]);
  });

  it('leaves out the rooms the user only was invited to, and rooms of nobody', () => {
    expect(sharedRooms(whoisDesk(0, 'invite'), ACCOUNT.key, BOB)).toStrictEqual([]);
    expect(sharedRooms(whoisDesk(0), ACCOUNT.key, '@nobody:wired.example')).toStrictEqual([]);
  });

  it('lists nothing for no account or an account with no Matrix state', () => {
    expect(sharedRooms(whoisDesk(0), null, BOB)).toStrictEqual([]);
    expect(sharedRooms(roomDesk(), ACCOUNT.key, BOB)).toStrictEqual([]);
  });
});

describe(presenceOf, () => {
  it('gives what /sync said, and null when it said nothing or there is no account', () => {
    const state = appReducer(whoisDesk(0), presenceAction(BOB, 'online'));

    expect(presenceOf(state, ACCOUNT.key, BOB)).toStrictEqual({ state: 'online' });
    expect(presenceOf(state, ACCOUNT.key, ME)).toBeNull();
    expect(presenceOf(state, null, BOB)).toBeNull();
    expect(presenceOf(roomDesk(), ACCOUNT.key, BOB)).toBeNull();
  });
});

describe(roomWindowNumber, () => {
  const focused = { userId: BOB, roomId: ROOM_ID };

  it('counts the room window as /win does, after the status window', () => {
    expect(roomWindowNumber(whoisDesk(0), ACCOUNT.key, focused)).toBe(2);
  });

  it('is null without a room, for another account, or once the window is closed', () => {
    const closed = appReducer(whoisDesk(0), {
      type: 'windows',
      action: { type: 'close', id: ROOM_WINDOW },
    });

    expect(roomWindowNumber(whoisDesk(0), ACCOUNT.key, { userId: BOB, roomId: null })).toBeNull();
    expect(roomWindowNumber(whoisDesk(0), null, focused)).toBeNull();
    expect(roomWindowNumber(closed, ACCOUNT.key, focused)).toBeNull();
  });
});

describe(whoisActions, () => {
  const focused = { userId: BOB, roomId: ROOM_ID };

  it('offers nothing when the window of the room has been closed', () => {
    const closed = appReducer(whoisDesk(100), {
      type: 'windows',
      action: { type: 'close', id: ROOM_WINDOW },
    });

    expect(whoisActions(closed, ACCOUNT.key, focused)).toStrictEqual([]);
  });

  it('offers kick and ban to somebody with the power for them, to a member of the room', () => {
    expect(whoisActions(whoisDesk(100), ACCOUNT.key, focused)).toStrictEqual(['kick', 'ban']);
  });

  it('offers the invite to somebody who left, and nothing to somebody without power over a member', () => {
    expect(whoisActions(whoisDesk(100, 'leave'), ACCOUNT.key, focused)).toStrictEqual([
      'invite',
      'ban',
    ]);
    expect(whoisActions(whoisDesk(0), ACCOUNT.key, focused)).toStrictEqual([]);
  });

  it('offers nothing without a focused room, an account, or a room that was delivered', () => {
    expect(whoisActions(whoisDesk(100), ACCOUNT.key, { userId: BOB, roomId: null })).toStrictEqual(
      [],
    );
    expect(whoisActions(whoisDesk(100), null, focused)).toStrictEqual([]);
    expect(whoisActions(roomDesk(), ACCOUNT.key, focused)).toStrictEqual([]);
    expect(
      whoisActions(whoisDesk(100), ACCOUNT.key, { userId: BOB, roomId: '!other:x' }),
    ).toStrictEqual([]);
  });
});

describe(whoisTargetOf, () => {
  it('reads the target of the window that shows a Matrix whois, and of no other', () => {
    const target = { userId: BOB, roomId: ROOM_ID };
    const whois = appReducer(roomDesk(), {
      type: 'windows',
      action: matrixWhoisOpen(ACCOUNT.key, target),
    });
    const fedi = appReducer(whois, {
      type: 'windows',
      action: {
        type: 'open',
        ref: { kind: 'profile', accountKey: ACCOUNT.key, target: '109' },
        title: '@x',
      },
    });

    expect(whoisTargetOf(whois, whois.windows.activeId)).toStrictEqual(target);
    expect(whoisTargetOf(fedi, fedi.windows.activeId)).toBeNull();
    expect(whoisTargetOf(fedi, 'profile:gone')).toBeNull();
  });
});
