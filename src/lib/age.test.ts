import { describe, expect, it } from 'vitest';

import { ageParts } from './age';

const NOW = new Date('2026-12-05T14:02:00.000Z');

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

describe(ageParts, () => {
  it.each([
    ['0 s', 0, { unit: 'now', amount: 0 }],
    ['4.999 s', 4999, { unit: 'now', amount: 0 }],
    ['5 s', 5 * SECOND, { unit: 'seconds', amount: 5 }],
    ['59.999 s', 59_999, { unit: 'seconds', amount: 59 }],
    ['60 s', MINUTE, { unit: 'minutes', amount: 1 }],
    ['59 min', 59 * MINUTE, { unit: 'minutes', amount: 59 }],
    ['60 min', HOUR, { unit: 'hours', amount: 1 }],
    ['23 h', 23 * HOUR, { unit: 'hours', amount: 23 }],
    ['24 h', DAY, { unit: 'days', amount: 1 }],
    ['6 d 23 h', 6 * DAY + 23 * HOUR, { unit: 'days', amount: 6 }],
    ['7 d', 7 * DAY, { unit: 'date', amount: 0 }],
  ])('tells %s elapsed', (_name, elapsed, parts) => {
    expect(ageParts(new Date(NOW.getTime() - elapsed), NOW)).toStrictEqual(parts);
  });

  it('counts a moment in the future as now', () => {
    expect(ageParts(new Date(NOW.getTime() + DAY), NOW)).toStrictEqual({ unit: 'now', amount: 0 });
  });
});
