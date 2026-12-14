/**
 * Tests for the Connected weights endpoint over the shared MSW server: all
 * nine keys are read, the two a server may leave out read as null, a PUT
 * holds exactly the patch, and a refusal passes through.
 */
import { describe, expect, it } from 'vitest';

import { getWeights, putWeights } from './connectedWeights';
import { ok } from '../../lib/result';
import { ALL_WEIGHTS, BASE_WEIGHTS, serveWeights } from '../../test/weights';

const SESSION = { origin: 'https://wired.example', token: 'secret' };

describe(getWeights, () => {
  it('reads all nine weights', async () => {
    const calls = serveWeights(ALL_WEIGHTS);

    await expect(getWeights(SESSION)).resolves.toStrictEqual(ok(ALL_WEIGHTS));

    expect(calls).toStrictEqual([{ method: 'GET', body: null, auth: 'Bearer secret' }]);
  });

  it('reads content and visual as null when the server leaves them out', async () => {
    serveWeights(BASE_WEIGHTS);

    await expect(getWeights(SESSION)).resolves.toStrictEqual(
      ok({ ...BASE_WEIGHTS, content: null, visual: null }),
    );
  });

  it('refuses an answer without one of the other seven', async () => {
    serveWeights({ affinity: 1 });

    await expect(getWeights(SESSION)).resolves.toMatchObject({
      ok: false,
      error: { kind: 'parse' },
    });
  });
});

describe(putWeights, () => {
  it('sends exactly the patch', async () => {
    const calls = serveWeights(ALL_WEIGHTS);

    await expect(putWeights(SESSION, { visual: 0.5 })).resolves.toStrictEqual(ok(ALL_WEIGHTS));

    expect(calls).toStrictEqual([{ method: 'PUT', body: { visual: 0.5 }, auth: 'Bearer secret' }]);
  });

  it('passes a 422 through', async () => {
    serveWeights({ error: 'content must be between 0 and 3' }, 422);

    await expect(putWeights(SESSION, { content: 3 })).resolves.toMatchObject({
      ok: false,
      error: { kind: 'http', status: 422 },
    });
  });
});
