/** Tests for the times of scheduled posts: the earliest allowed and what a reader may type. */
import { describe, expect, it } from 'vitest';

import { earliestSchedule, localInputValue, parseScheduleTime } from './scheduleTime';

/** 5 December 2026, 09:00:00 local. */
const NOW = new Date(2026, 11, 5, 9, 0, 0);

describe(earliestSchedule, () => {
  it('is five minutes on at a whole minute', () => {
    expect(earliestSchedule(NOW)).toStrictEqual(new Date(2026, 11, 5, 9, 5));
  });

  it('rounds up to the next whole minute', () => {
    const later = new Date(2026, 11, 5, 9, 0, 1);

    expect(earliestSchedule(later)).toStrictEqual(new Date(2026, 11, 5, 9, 6));
  });
});

describe(parseScheduleTime, () => {
  it.each([
    ['2026-12-05 10:00', new Date(2026, 11, 5, 10, 0)],
    ['2026-12-05T10:00', new Date(2026, 11, 5, 10, 0)],
    ['+30m', new Date(2026, 11, 5, 9, 30)],
    ['+2h', new Date(2026, 11, 5, 11, 0)],
    ['+1d', new Date(2026, 11, 6, 9, 0)],
  ])('reads %s', (text, expected) => {
    expect(parseScheduleTime(text, NOW)).toStrictEqual(expected);
  });

  it('rounds a span up to a whole minute', () => {
    const later = new Date(2026, 11, 5, 9, 0, 20);

    expect(parseScheduleTime('+5m', later)).toStrictEqual(new Date(2026, 11, 5, 9, 6));
  });

  it.each(['', 'tomorrow', '+2w', '2026-02-30 10:00', '2026-13-01 10:00', '+999999999999d'])(
    'refuses %j',
    (text) => {
      expect(parseScheduleTime(text, NOW)).toBeNull();
    },
  );
});

describe(localInputValue, () => {
  it('pads every part', () => {
    expect(localInputValue(new Date(2026, 0, 2, 3, 4))).toBe('2026-01-02T03:04');
  });
});
