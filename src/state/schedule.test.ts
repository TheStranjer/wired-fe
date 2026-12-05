/**
 * Tests for the five-minute rule and its words: now+4:59 is refused naming the
 * earliest time, which is rounded up to the next minute, and what was scheduled
 * is said in local time.
 */
import { describe, expect, it } from 'vitest';

import { resolveSchedule, scheduledNote, withSchedule } from './schedule';
import { formatSchedule } from '../i18n/format';
import { err, ok } from '../lib/result';

/** 5 December 2026, 09:00:01 local. */
const CLOCK = { now: new Date(2026, 11, 5, 9, 0, 1), clockFormat: '24h' } as const;
const TOO_SOON = 'Scheduling needs at least 5 minutes: the earliest is 2026-12-05 09:06.';

describe(resolveSchedule, () => {
  it('refuses a time under five minutes away', () => {
    expect(resolveSchedule('2026-12-05 09:05', CLOCK)).toStrictEqual(err(TOO_SOON));
  });

  it('takes the earliest time, as UTC', () => {
    expect(resolveSchedule('2026-12-05 09:06', CLOCK)).toStrictEqual(
      ok(new Date(2026, 11, 5, 9, 6).toISOString()),
    );
  });

  it('refuses what is not a time', () => {
    expect(resolveSchedule('soon', CLOCK)).toStrictEqual(
      err('Not a time: soon. Try 2026-12-05 10:00, +30m, +2h, +1d.'),
    );
  });
});

describe(withSchedule, () => {
  it.each([undefined, ''])('leaves the draft alone for a field of %j', (field) => {
    expect(withSchedule({ text: 'hi' }, field, CLOCK)).toStrictEqual(ok({ text: 'hi' }));
  });

  it('adds the time, or refuses it', () => {
    const scheduledAt = new Date(2026, 11, 5, 10, 0).toISOString();

    expect(withSchedule({ text: 'hi' }, '2026-12-05T10:00', CLOCK)).toStrictEqual(
      ok({ text: 'hi', scheduledAt }),
    );
    expect(withSchedule({ text: 'hi' }, '2026-12-05T09:01', CLOCK)).toStrictEqual(err(TOO_SOON));
  });
});

describe(scheduledNote, () => {
  it('names the local time', () => {
    const at = new Date(2026, 11, 5, 10, 0).toISOString();

    expect(scheduledNote(at, '24h')).toBe('Scheduled for 2026-12-05 10:00.');
  });

  it('formats an invalid date as nothing', () => {
    expect(formatSchedule('en', new Date('no'), '24h')).toBe('');
  });
});
