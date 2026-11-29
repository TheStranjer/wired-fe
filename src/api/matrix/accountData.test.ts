/**
 * Tests `getAccountData` and `setAccountData` against the spec's `m.direct`
 * example (fixtures/matrix/account_data_direct.json).
 */
import { describe, expect, it } from 'vitest';

import { getAccountData, setAccountData } from './accountData';
import { MATRIX_SESSION, answerMatrix } from '../../test/matrixCalls';
import direct from '../fixtures/matrix/account_data_direct.json';
import empty from '../fixtures/matrix/empty.json';

const KEY = { userId: '@alice:example.org', type: 'm.direct' };
const PATH = '/v3/user/%40alice%3Aexample.org/account_data/m.direct';

describe(getAccountData, () => {
  it('returns the content', async () => {
    const calls = answerMatrix(direct);

    const result = await getAccountData(MATRIX_SESSION, KEY);

    expect(calls).toStrictEqual([{ method: 'GET', path: PATH, search: '', body: null }]);
    expect(result).toStrictEqual({ ok: true, value: direct });
  });

  it('fails with the matrix error of unset data', async () => {
    answerMatrix({ errcode: 'M_NOT_FOUND', error: 'Account data not found.' }, 404);

    const result = await getAccountData(MATRIX_SESSION, KEY);

    expect(result).toMatchObject({
      ok: false,
      error: { kind: 'matrix', status: 404, error: { type: 'not-found' } },
    });
  });
});

describe(setAccountData, () => {
  it('puts the content', async () => {
    const calls = answerMatrix(empty);

    const result = await setAccountData(MATRIX_SESSION, { ...KEY, content: direct });

    expect(calls).toStrictEqual([{ method: 'PUT', path: PATH, search: '', body: direct }]);
    expect(result).toStrictEqual({ ok: true, value: undefined });
  });
});
