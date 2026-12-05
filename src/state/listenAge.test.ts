/** Tests for the `listenMaxAge` value (WFE-444, decision 23). */
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import {
  formatListenMaxAge,
  listenMaxAgeMs,
  ListenMaxAgeSchema,
  parseListenMaxAge,
} from './listenAge';

describe('a listen max age', () => {
  it.each([
    ['30m', { amount: 30, unit: 'minutes' }, 1_800_000],
    ['5h', { amount: 5, unit: 'hours' }, 18_000_000],
    ['2d', { amount: 2, unit: 'days' }, 172_800_000],
    ['99d', { amount: 99, unit: 'days' }, 8_553_600_000],
  ] as const)('reads and writes %s', (word, age, ms) => {
    expect(parseListenMaxAge(word)).toStrictEqual(age);
    expect(formatListenMaxAge(age)).toBe(word);
    expect(listenMaxAgeMs(age)).toBe(ms);
  });

  it.each(['0d', '100h', 'abc', '5', '1w', '1.5h', ''])('refuses %j', (word) => {
    expect(parseListenMaxAge(word)).toBeNull();
  });

  it.each([0, 100, 1.5])('does not store an amount of %d', (amount) => {
    expect(v.safeParse(ListenMaxAgeSchema, { amount, unit: 'days' }).success).toBe(false);
  });
});
