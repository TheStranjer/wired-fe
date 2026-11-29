/**
 * Tests `setTyping` against the spec's `PUT /rooms/{roomId}/typing/{userId}`.
 */
import { describe, expect, it } from 'vitest';

import { setTyping } from './typing';
import { MATRIX_SESSION, answerMatrix } from '../../test/matrixCalls';
import empty from '../fixtures/matrix/empty.json';

const PATH = '/v3/rooms/!room%3Aexample.org/typing/%40alice%3Aexample.org';

describe(setTyping, () => {
  it('puts typing with the 30 second timeout', async () => {
    const calls = answerMatrix(empty);

    const result = await setTyping(MATRIX_SESSION, {
      roomId: '!room:example.org',
      userId: '@alice:example.org',
      typing: true,
    });

    expect(calls).toStrictEqual([
      { method: 'PUT', path: PATH, search: '', body: { typing: true, timeout: 30_000 } },
    ]);
    expect(result).toStrictEqual({ ok: true, value: undefined });
  });

  it('puts typing false without a timeout', async () => {
    const calls = answerMatrix(empty);

    await setTyping(MATRIX_SESSION, {
      roomId: '!room:example.org',
      userId: '@alice:example.org',
      typing: false,
    });

    expect(calls).toStrictEqual([
      { method: 'PUT', path: PATH, search: '', body: { typing: false } },
    ]);
  });

  it('fails with the matrix error of a refusal', async () => {
    answerMatrix({ errcode: 'M_FORBIDDEN', error: 'You are not in the room.' }, 403);

    const result = await setTyping(MATRIX_SESSION, {
      roomId: '!room:example.org',
      userId: '@alice:example.org',
      typing: true,
    });

    expect(result).toMatchObject({
      ok: false,
      error: { kind: 'matrix', status: 403, error: { type: 'forbidden' } },
    });
  });
});
