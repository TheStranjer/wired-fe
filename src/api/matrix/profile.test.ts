/**
 * Tests `getProfile` against the spec's example (fixtures/matrix/profile.json).
 */
import { describe, expect, it } from 'vitest';

import { getProfile } from './profile';
import { MATRIX_SESSION, answerMatrix } from '../../test/matrixCalls';
import profile from '../fixtures/matrix/profile.json';

describe(getProfile, () => {
  it('maps the spec example onto displayName and avatarUrl', async () => {
    const calls = answerMatrix(profile);

    const result = await getProfile(MATRIX_SESSION, '@alice:example.org');

    expect(calls).toStrictEqual([
      { method: 'GET', path: '/v3/profile/%40alice%3Aexample.org', search: '', body: null },
    ]);
    expect(result).toStrictEqual({
      ok: true,
      value: { displayName: 'Alice Margatroid', avatarUrl: 'mxc://matrix.org/SDGdghriugerRg' },
    });
  });

  it('reports a profile without fields as nulls', async () => {
    answerMatrix({});

    await expect(getProfile(MATRIX_SESSION, '@bob:example.org')).resolves.toStrictEqual({
      ok: true,
      value: { displayName: null, avatarUrl: null },
    });
  });
});
