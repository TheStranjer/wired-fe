/**
 * Tests for the room aliases (WFE-372): the canonical alias and the
 * alternatives of a room, every alias of an account's joined rooms, and the
 * joined room an alias or an id names.
 */
import { describe, expect, it } from 'vitest';

import { type AppState, initialAppState } from './appState';
import { createMatrixRoom } from './matrixRoom';
import { joinedAliases, joinedRoom, roomAliases } from './matrixRoomAlias';
import { ACCOUNT, ROOM_ID, roomDesk, roomSync, stateEvent } from '../test/roomWindow';

const CANONICAL = stateEvent('$a', 'm.room.canonical_alias', {
  alias: '#lain:wired.example',
  alt_aliases: ['#wired:wired.example', 7, ''],
});

/** The desk of a room with {@link CANONICAL}. */
function desk(): AppState {
  return roomDesk(roomSync({ state: [CANONICAL] }));
}

describe(roomAliases, () => {
  it('lists the canonical alias, then the alternatives that are text', () => {
    const room = joinedRoom(desk(), ACCOUNT.key, ROOM_ID);

    expect(roomAliases(room?.state ?? createMatrixRoom(ROOM_ID))).toStrictEqual([
      '#lain:wired.example',
      '#wired:wired.example',
    ]);
  });

  it('lists none for a room that announces none', () => {
    expect(roomAliases(createMatrixRoom(ROOM_ID))).toStrictEqual([]);
  });
});

describe(joinedAliases, () => {
  it('lists the aliases of the rooms the account is in', () => {
    expect(joinedAliases(desk(), ACCOUNT.key)).toStrictEqual([
      '#lain:wired.example',
      '#wired:wired.example',
    ]);
  });

  it('lists none for no account or an account `/sync` has not spoken of', () => {
    expect(joinedAliases(desk(), null)).toStrictEqual([]);
    expect(joinedAliases(initialAppState(), ACCOUNT.key)).toStrictEqual([]);
  });
});

describe(joinedRoom, () => {
  it('finds a room by its id and by any of its aliases', () => {
    const state = desk();

    expect(joinedRoom(state, ACCOUNT.key, ROOM_ID)?.state.roomId).toBe(ROOM_ID);
    expect(joinedRoom(state, ACCOUNT.key, '#wired:wired.example')?.state.roomId).toBe(ROOM_ID);
  });

  it('finds nothing for a room the account is not in', () => {
    const state = desk();

    expect(joinedRoom(state, ACCOUNT.key, '!other:wired.example')).toBeNull();
    expect(joinedRoom(state, ACCOUNT.key, '#other:wired.example')).toBeNull();
    expect(joinedRoom(state, null, ROOM_ID)).toBeNull();
    expect(joinedRoom(state, null, '#lain:wired.example')).toBeNull();
    expect(joinedRoom(initialAppState(), ACCOUNT.key, ROOM_ID)).toBeNull();
  });
});
