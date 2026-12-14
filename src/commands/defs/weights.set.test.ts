/**
 * Tests for changing the weights with /weights: setting one, resetting all,
 * the refusals made before any request, the usage, and a server's error.
 */
import { describe, expect, it } from 'vitest';

import { capabilitiesOn } from '../../capabilities/testCapabilities';
import { ALL_WEIGHTS, serveWeights, weightsSession } from '../../test/weights';

const SUPPORTED = capabilitiesOn('wired', ['connectedTimeline']);

describe('/weights <name> <value>', () => {
  it('sends the one weight and says what it is now', async () => {
    const calls = serveWeights(ALL_WEIGHTS);
    const run = weightsSession(SUPPORTED);

    await expect(run.run('  exploration   0.50 ')).resolves.toBe('');

    expect(calls).toStrictEqual([
      { method: 'PUT', body: { exploration: 0.5 }, auth: 'Bearer token' },
    ]);
    expect(run.printed()).toStrictEqual(['exploration is now 0.5.']);
  });

  it.each([
    ['likes 1', 'There is no weight called likes.'],
    ['affinity high', 'high is not a number.'],
    ['affinity -1', '-1 is not a number.'],
    ['affinity 3.5', 'affinity goes from 0 to 3.'],
    ['exploration 1', 'exploration goes from 0 to 0.5.'],
  ])('refuses %j without a request', async (args, refusal) => {
    const calls = serveWeights(ALL_WEIGHTS);

    await expect(weightsSession(SUPPORTED).run(args)).resolves.toBe(refusal);

    expect(calls).toStrictEqual([]);
  });

  it.each(['affinity', 'bogus', 'affinity 1 2', 'reset now', 'reset 1 2'])(
    'answers %j with the usage, without a request',
    async (args) => {
      const calls = serveWeights(ALL_WEIGHTS);

      await expect(weightsSession(SUPPORTED).run(args)).resolves.toBe(
        '/weights [reset | <name> <value>]',
      );

      expect(calls).toStrictEqual([]);
    },
  );
});

describe('/weights reset', () => {
  it('sends every default and says so', async () => {
    const calls = serveWeights(ALL_WEIGHTS);
    const run = weightsSession(SUPPORTED);

    await expect(run.run('reset')).resolves.toBe('');

    expect(calls.map((call) => call.body)).toStrictEqual([
      {
        affinity: 1,
        social_proof: 1,
        velocity: 1,
        tag_affinity: 1,
        replies: 1,
        exploration: 0.2,
        out_of_network: 0.7,
        content: 1,
        visual: 1,
      },
    ]);
    expect(run.printed()).toStrictEqual(['Every Connected weight is back to its default.']);
  });
});

describe('a server error', () => {
  it.each(['', 'content 2', 'reset'])('passes a 422 message through for %j', async (args) => {
    serveWeights({ error: 'content must be between 0 and 3' }, 422);
    const run = weightsSession(SUPPORTED);

    const failure = await run.run(args);

    expect(failure).toContain("Couldn't read or change the weights: ");
    expect(failure).toContain('content must be between 0 and 3');
    expect(run.printed()).toStrictEqual([]);
  });
});
