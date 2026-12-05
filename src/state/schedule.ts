/**
 * What every path to a scheduled post shares (decision 24): the composer,
 * `/post`, `/compose` and `/scheduled move` read a time and refuse one that is
 * too soon here, and say what was scheduled in the same words.
 */

import type { Draft } from './draft';
import { activeLocale } from '../i18n/activeLocale';
import { formatSchedule } from '../i18n/format';
import { t } from '../i18n/translate';
import { type Result, err, ok } from '../lib/result';
import { earliestSchedule, parseScheduleTime } from '../lib/scheduleTime';
import type { ClockFormat } from '../lib/time';

/** The examples the refusal of an unreadable time offers. */
const EXAMPLES = '2026-12-05 10:00, +30m, +2h, +1d';

/** The moment and clock a time is read and worded with. */
export type ScheduleClock = {
  readonly now: Date;
  readonly clockFormat: ClockFormat;
};

/**
 * The ISO 8601 UTC time {@link text} names, to send; the refusal to show when
 * it is not a time or is sooner than the earliest allowed, which it names.
 */
export function resolveSchedule(text: string, clock: ScheduleClock): Result<string, string> {
  const time = parseScheduleTime(text, clock.now);
  if (time === null) {
    return err(t('state.schedule_invalid', { word: text, examples: EXAMPLES }));
  }
  const earliest = earliestSchedule(clock.now);
  if (time < earliest) {
    const shown = formatSchedule(activeLocale(), earliest, clock.clockFormat);
    return err(t('state.schedule_too_soon', { time: shown }));
  }
  return ok(time.toISOString());
}

/** {@link draft} scheduled for what the composer's time field holds; unchanged while it holds none. */
export function withSchedule(
  draft: Draft,
  field: string | undefined,
  clock: ScheduleClock,
): Result<Draft, string> {
  if (field === undefined || field === '') {
    return ok(draft);
  }
  const time = resolveSchedule(field, clock);
  return time.ok ? ok({ ...draft, scheduledAt: time.value }) : time;
}

/** `Scheduled for 2026-12-05 10:00.`, in the reader's local time. */
export function scheduledNote(scheduledAt: string, clockFormat: ClockFormat): string {
  const time = formatSchedule(activeLocale(), new Date(scheduledAt), clockFormat);
  return t('state.scheduled_for', { time });
}
