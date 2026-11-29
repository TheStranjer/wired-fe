/**
 * Tests `resolveAlias` against the spec's example (fixtures/matrix/directory_alias.json).
 */
import { describe, expect, it } from 'vitest';

import { resolveAlias } from './directory';
import { MATRIX_SESSION, answerMatrix } from '../../test/matrixCalls';
import alias from '../fixtures/matrix/directory_alias.json';

describe(resolveAlias, () => {
  it('maps the spec example onto roomId and servers', async () => {
    const calls = answerMatrix(alias);

    const result = await resolveAlias(MATRIX_SESSION, '#monkeys:matrix.org');

    expect(calls).toStrictEqual([
      { method: 'GET', path: '/v3/directory/room/%23monkeys%3Amatrix.org', search: '', body: null },
    ]);
    expect(result).toStrictEqual({
      ok: true,
      value: {
        roomId: '!abnjk1jdasj98:capuchins.com',
        servers: ['capuchins.com', 'matrix.org', 'another.com'],
      },
    });
  });
});
