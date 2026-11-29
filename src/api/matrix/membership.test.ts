/**
 * Tests the membership actions (leave, forget, invite, kick, ban, unban)
 * against the spec's empty `{}` answer (fixtures/matrix/empty.json).
 */
import { describe, expect, it } from 'vitest';

import {
  banUser,
  forgetRoom,
  inviteUser,
  kickUser,
  leaveRoom,
  unbanUser,
  type UserTarget,
} from './membership';
import { MATRIX_SESSION, answerMatrix } from '../../test/matrixCalls';
import empty from '../fixtures/matrix/empty.json';

const ROOM = '!au1ba7o:matrix.org';
const ENCODED_ROOM = '!au1ba7o%3Amatrix.org';
const TARGET: UserTarget = {
  roomId: ROOM,
  userId: '@cheeky_monkey:matrix.org',
  reason: 'Telling unfunny jokes',
};
const USER_BODY = { user_id: '@cheeky_monkey:matrix.org', reason: 'Telling unfunny jokes' };

describe(leaveRoom, () => {
  it('posts the reason', async () => {
    const calls = answerMatrix(empty);

    const result = await leaveRoom(MATRIX_SESSION, { roomId: ROOM, reason: 'bye' });

    expect(calls).toStrictEqual([
      {
        method: 'POST',
        path: `/v3/rooms/${ENCODED_ROOM}/leave`,
        search: '',
        body: { reason: 'bye' },
      },
    ]);
    expect(result).toStrictEqual({ ok: true, value: undefined });
  });
});

describe(forgetRoom, () => {
  it('posts without a body', async () => {
    const calls = answerMatrix(empty);

    const result = await forgetRoom(MATRIX_SESSION, ROOM);

    expect(calls).toStrictEqual([
      { method: 'POST', path: `/v3/rooms/${ENCODED_ROOM}/forget`, search: '', body: null },
    ]);
    expect(result).toStrictEqual({ ok: true, value: undefined });
  });
});

describe.each([
  ['invite', inviteUser],
  ['kick', kickUser],
  ['ban', banUser],
  ['unban', unbanUser],
] as const)('the %s action', (action, call) => {
  it('posts the user id and reason', async () => {
    const calls = answerMatrix(empty);

    const result = await call(MATRIX_SESSION, TARGET);

    expect(calls).toStrictEqual([
      { method: 'POST', path: `/v3/rooms/${ENCODED_ROOM}/${action}`, search: '', body: USER_BODY },
    ]);
    expect(result).toStrictEqual({ ok: true, value: undefined });
  });
});
