/**
 * Tests `getJoinedRooms` against the spec's example (fixtures/matrix/joined_rooms.json).
 */
import { describe, expect, it } from 'vitest';

import { getJoinedRooms } from './joinedRooms';
import { MATRIX_SESSION, answerMatrix } from '../../test/matrixCalls';
import joinedRooms from '../fixtures/matrix/joined_rooms.json';

describe(getJoinedRooms, () => {
  it('returns the room ids', async () => {
    const calls = answerMatrix(joinedRooms);

    const result = await getJoinedRooms(MATRIX_SESSION);

    expect(calls).toStrictEqual([
      { method: 'GET', path: '/v3/joined_rooms', search: '', body: null },
    ]);
    expect(result).toStrictEqual({ ok: true, value: ['!foo:example.com'] });
  });
});
