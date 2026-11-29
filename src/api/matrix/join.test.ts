/**
 * Tests `joinRoom` against the spec's example (fixtures/matrix/join.json).
 */
import { describe, expect, it } from 'vitest';

import { joinRoom } from './join';
import { MATRIX_SESSION, answerMatrix } from '../../test/matrixCalls';
import join from '../fixtures/matrix/join.json';

describe(joinRoom, () => {
  it('joins by alias, repeating via, and returns the room id', async () => {
    const calls = answerMatrix(join);

    const result = await joinRoom(MATRIX_SESSION, {
      roomIdOrAlias: '#monkeys:matrix.org',
      via: ['matrix.org', 'elsewhere.ca'],
      reason: 'Looking for support',
    });

    expect(calls).toStrictEqual([
      {
        method: 'POST',
        path: '/v3/join/%23monkeys%3Amatrix.org',
        search: '?via=matrix.org&via=elsewhere.ca',
        body: { reason: 'Looking for support' },
      },
    ]);
    expect(result).toStrictEqual({ ok: true, value: '!d41d8cd:matrix.org' });
  });

  it('sends no query without via', async () => {
    const calls = answerMatrix(join);

    await joinRoom(MATRIX_SESSION, { roomIdOrAlias: '!d41d8cd:matrix.org' });

    expect(calls[0]).toStrictEqual({
      method: 'POST',
      path: '/v3/join/!d41d8cd%3Amatrix.org',
      search: '',
      body: {},
    });
  });
});
