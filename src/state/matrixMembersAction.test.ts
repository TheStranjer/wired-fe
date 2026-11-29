/**
 * Tests for the `matrixMembers` action (WFE-390): the full member list of a
 * room replaces the partial roster, marks it complete and updates the room's
 * member state events; a room the account is not in changes nothing.
 */
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import type { MatrixMembersAction } from './matrixMembersAction';
import { displayNames } from './matrixRoomMembers';
import { appReducer } from './reducer';
import { SyncResponseSchema } from '../api/schemas/matrix/sync';
import { matrixSetup } from '../test/matrixSession';

/** A member event of room `!r:x`. */
function member(userId: string, membership: string, displayname?: string) {
  return {
    event_id: `$${userId}`,
    type: 'm.room.member',
    sender: userId,
    origin_server_ts: 1,
    room_id: '!r:x',
    state_key: userId,
    content: { membership, ...(displayname === undefined ? {} : { displayname }) },
  };
}

/** Lain's state with room `!r:x` and one member, bob. */
function desk() {
  const { deps, key } = matrixSetup();
  const state = appReducer(deps.getState(), {
    type: 'matrixSynced',
    accountKey: key,
    response: v.parse(SyncResponseSchema, {
      next_batch: 's',
      rooms: { join: { '!r:x': { state: { events: [member('@bob:x', 'join')] } } } },
    }),
  });
  return { state, key };
}

describe('matrixMembers', () => {
  it('completes the roster and takes in the members the list brings', () => {
    const { state, key } = desk();
    const action: MatrixMembersAction = {
      type: 'matrixMembers',
      accountKey: key,
      roomId: '!r:x',
      events: [member('@bob:x', 'join'), member('@navi:x', 'invite', 'Navi')],
    };

    const room = appReducer(state, action).matrix.get(key)?.rooms.get('!r:x');

    expect(room?.members.complete).toBe(true);
    expect([...(room?.members.byUserId.keys() ?? [])]).toStrictEqual(['@bob:x', '@navi:x']);
    expect(room === undefined ? [] : displayNames(room.state, ['@navi:x'])).toStrictEqual(['Navi']);
  });

  it('changes nothing for a room the account is not in', () => {
    const { state, key } = desk();

    const next = appReducer(state, {
      type: 'matrixMembers',
      accountKey: key,
      roomId: '!gone:x',
      events: [],
    });

    expect(next).toBe(state);
  });

  it('changes nothing for an account without Matrix state', () => {
    const { state } = desk();

    const next = appReducer(state, {
      type: 'matrixMembers',
      accountKey: 'nobody',
      roomId: '!r:x',
      events: [],
    });

    expect(next).toBe(state);
  });
});
