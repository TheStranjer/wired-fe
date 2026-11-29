/**
 * Tests `setPresenceStatus` against the spec's `PUT /presence/{userId}/status`.
 */
import { describe, expect, it } from 'vitest';

import { setPresenceStatus } from './presence';
import { MATRIX_SESSION, answerMatrix } from '../../test/matrixCalls';
import empty from '../fixtures/matrix/empty.json';

const PATH = '/v3/presence/%40alice%3Aexample.org/status';

describe(setPresenceStatus, () => {
  it('puts the presence with its status message', async () => {
    const calls = answerMatrix(empty);

    const result = await setPresenceStatus(MATRIX_SESSION, {
      userId: '@alice:example.org',
      presence: 'unavailable',
      statusMsg: 'at lunch',
    });

    expect(calls).toStrictEqual([
      {
        method: 'PUT',
        path: PATH,
        search: '',
        body: { presence: 'unavailable', status_msg: 'at lunch' },
      },
    ]);
    expect(result).toStrictEqual({ ok: true, value: undefined });
  });

  it('leaves the status message out when there is none', async () => {
    const calls = answerMatrix(empty);

    await setPresenceStatus(MATRIX_SESSION, { userId: '@alice:example.org', presence: 'online' });

    expect(calls).toStrictEqual([
      { method: 'PUT', path: PATH, search: '', body: { presence: 'online' } },
    ]);
  });

  it('fails with the matrix error of a refusal', async () => {
    answerMatrix({ errcode: 'M_FORBIDDEN', error: 'You are not allowed.' }, 403);

    const result = await setPresenceStatus(MATRIX_SESSION, {
      userId: '@bob:example.org',
      presence: 'online',
    });

    expect(result).toMatchObject({
      ok: false,
      error: { kind: 'matrix', status: 403, error: { type: 'forbidden' } },
    });
  });
});
