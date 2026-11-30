/** Tests the age of a moment in words: the largest whole unit, now for under a minute, the future as now. */
import { describe, expect, it } from 'vitest';

import { formatAge } from './formatAge';

const NOW = Date.UTC(2026, 10, 30, 12, 0, 0);
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

describe(formatAge, () => {
  it('reads under a minute as now', () => {
    expect(formatAge('en', NOW, NOW - 30_000)).toBe('now');
  });

  it('counts whole minutes, hours and days, the largest that fits', () => {
    expect(formatAge('en', NOW, NOW - 5 * MINUTE)).toBe('5 minutes ago');
    expect(formatAge('en', NOW, NOW - 3 * HOUR - 20 * MINUTE)).toBe('3 hours ago');
    expect(formatAge('en', NOW, NOW - 4 * DAY)).toBe('4 days ago');
  });

  it('reads one day ago as yesterday', () => {
    expect(formatAge('en', NOW, NOW - DAY)).toBe('yesterday');
  });

  it('reads a moment in the future as now', () => {
    expect(formatAge('en', NOW, NOW + HOUR)).toBe('now');
  });

  it('words the age in the given language, from one formatter per language', () => {
    expect(formatAge('de', NOW, NOW - 2 * HOUR)).toBe(formatAge('de', NOW, NOW - 2 * HOUR));
    expect(formatAge('de', NOW, NOW - 2 * HOUR)).toContain('2');
    expect(formatAge('de', NOW, NOW - 2 * HOUR)).not.toBe(formatAge('en', NOW, NOW - 2 * HOUR));
  });
});
