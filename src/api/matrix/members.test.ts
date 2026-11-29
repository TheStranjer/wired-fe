/**
 * Tests `getRoomMembers` and `getJoinedMembers` against the spec's example
 * responses (fixtures/matrix/members.json and joined_members.json).
 */
import { describe, expect, it } from 'vitest';

import { getJoinedMembers, getRoomMembers } from './members';
import { MATRIX_SESSION, answerMatrix } from '../../test/matrixCalls';
import joinedMembers from '../fixtures/matrix/joined_members.json';
import members from '../fixtures/matrix/members.json';

describe(getRoomMembers, () => {
  it('returns the member events and sends the filters', async () => {
    const calls = answerMatrix(members);

    const result = await getRoomMembers(MATRIX_SESSION, {
      roomId: '!636q39766251:example.com',
      at: 'YWxsCgpOb25lLDM1ODcwOA',
      membership: 'join',
      notMembership: 'leave',
    });

    expect(calls[0]?.method).toBe('GET');
    expect(calls[0]?.path).toBe('/v3/rooms/!636q39766251%3Aexample.com/members');
    expect(Object.fromEntries(new URLSearchParams(calls[0]?.search))).toStrictEqual({
      at: 'YWxsCgpOb25lLDM1ODcwOA',
      membership: 'join',
      not_membership: 'leave',
    });
    expect(result).toMatchObject({
      ok: true,
      value: [{ type: 'm.room.member', state_key: '@alice:example.org' }],
    });
  });

  it('sends no query without filters', async () => {
    const calls = answerMatrix(members);

    await getRoomMembers(MATRIX_SESSION, { roomId: '!r:example.com' });

    expect(calls[0]?.search).toBe('');
  });
});

describe(getJoinedMembers, () => {
  it('maps the spec example onto profiles by user id', async () => {
    const calls = answerMatrix(joinedMembers);

    const result = await getJoinedMembers(MATRIX_SESSION, '!636q39766251:example.com');

    expect(calls[0]?.path).toBe('/v3/rooms/!636q39766251%3Aexample.com/joined_members');
    expect(result).toStrictEqual({
      ok: true,
      value: {
        '@bar:example.com': {
          displayName: 'Bar',
          avatarUrl: 'mxc://riot.ovh/printErCATzZijQsSDWorRaK',
        },
        '@baz:example.com': { displayName: null, avatarUrl: null },
      },
    });
  });
});
