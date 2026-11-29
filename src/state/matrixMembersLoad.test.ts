/**
 * Tests for the `matrixMembersLoaded` action: the full list a `/members`
 * fetch brought completes the room's members and keeps what `/sync` knew; an
 * answer for a room or account that is not there changes nothing.
 */
import { describe, expect, it } from 'vitest';

import { joined } from './matrixMembers';
import { type AppAction, appReducer } from './reducer';
import { ACCOUNT, ROOM_ID, roomDesk, roomSync, wireEvent } from '../test/roomWindow';

/** A membership event of {@link userId}. */
function member(userId: string, membership: string) {
  return { type: 'm.room.member', state_key: userId, content: { membership } };
}

/** The action that delivers {@link events} as the full list of {@link roomId}. */
function loaded(events: readonly ReturnType<typeof member>[], roomId = ROOM_ID): AppAction {
  return { type: 'matrixMembersLoaded', accountKey: ACCOUNT.key, roomId, events };
}

describe('matrixMembersLoaded', () => {
  it('folds the full list into the room and marks it complete', () => {
    const desk = roomDesk(
      roomSync({
        state: [{ ...wireEvent('$m', 'm.room.member', { membership: 'join' }), state_key: '@a:x' }],
      }),
    );

    const state = appReducer(desk, loaded([member('@b:x', 'join'), member('@c:x', 'invite')]));
    const members = state.matrix.get(ACCOUNT.key)?.rooms.get(ROOM_ID)?.members;

    expect(members?.complete).toBe(true);
    expect(members === undefined ? [] : joined(members)).toStrictEqual(['@a:x', '@b:x']);
  });

  it('changes nothing for a room the account is not in', () => {
    const desk = roomDesk(roomSync({}));

    expect(appReducer(desk, loaded([member('@b:x', 'join')], '!gone:x'))).toBe(desk);
  });

  it('changes nothing for an account with no Matrix state', () => {
    const desk = roomDesk();

    expect(appReducer(desk, loaded([member('@b:x', 'join')]))).toBe(desk);
  });
});
