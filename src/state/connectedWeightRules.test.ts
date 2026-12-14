/**
 * Tests for the Connected weight rules: every range edge and just past it,
 * the values that are not plain decimals, an unknown name, and the defaults.
 */
import { describe, expect, it } from 'vitest';

import { DEFAULT_WEIGHTS, WEIGHT_RANGES, parseWeight } from './connectedWeightRules';
import { WEIGHT_NAMES } from '../api/schemas/connectedWeights';
import { err, ok } from '../lib/result';

describe(parseWeight, () => {
  it.each([
    ['affinity', '0', 0],
    ['affinity', '3', 3],
    ['social_proof', '3.0', 3],
    ['velocity', '1.25', 1.25],
    ['tag_affinity', '3', 3],
    ['replies', '0', 0],
    ['exploration', '0', 0],
    ['exploration', '0.5', 0.5],
    ['out_of_network', '0', 0],
    ['out_of_network', '1', 1],
    ['content', '3', 3],
    ['visual', '3', 3],
  ] as const)('takes %s at %j', (name, typed, value) => {
    expect(parseWeight(name, typed)).toStrictEqual(ok({ name, value }));
  });

  it.each([
    ['affinity', '3.01'],
    ['social_proof', '3.01'],
    ['velocity', '4'],
    ['tag_affinity', '3.01'],
    ['replies', '3.01'],
    ['exploration', '0.51'],
    ['out_of_network', '1.01'],
    ['content', '3.01'],
    ['visual', '3.01'],
  ])('refuses %s at %j as out of range', (name, typed) => {
    expect(parseWeight(name, typed)).toStrictEqual(err('outOfRange'));
  });

  it.each(['-1', '-0', '1e2', '', '.5', '1.', '1,5', 'high'])(
    'refuses %j as not a number',
    (typed) => {
      expect(parseWeight('affinity', typed)).toStrictEqual(err('notANumber'));
    },
  );

  it.each(['likes', '', 'reset'])('refuses the unknown name %j', (name) => {
    expect(parseWeight(name, '1')).toStrictEqual(err('unknownName'));
  });
});

describe('the defaults', () => {
  it('are the server’s, each inside its range', () => {
    const values = WEIGHT_NAMES.map((name) => DEFAULT_WEIGHTS[name]);

    expect(values).toStrictEqual([1, 1, 1, 1, 1, 0.2, 0.7, 1, 1]);

    for (const name of WEIGHT_NAMES) {
      const [min, max] = WEIGHT_RANGES[name];

      expect(DEFAULT_WEIGHTS[name]).toBeGreaterThanOrEqual(min);
      expect(DEFAULT_WEIGHTS[name]).toBeLessThanOrEqual(max);
    }
  });
});
