/**
 * How old a post is, as a card says it (decision 15): `now`, `12s`, `3h`, `5d`,
 * then the date. The full local date and clock is the `title`, and the
 * accessible name words the age and that moment, since `12m` alone reads
 * poorly. It ticks by the page's one shared clock (./useNow).
 */
import type { JSX } from 'react';

import styles from './Timestamp.module.css';
import { useNow } from './useNow';
import { formatDay, formatMoment } from '../i18n/format';
import { useLocale, useT } from '../i18n/I18nProvider';
import type { MessageKey } from '../i18n/messages';
import { type AgeUnit, ageParts } from '../lib/age';
import type { ClockFormat } from '../lib/time';

/** The message each unit's short form is. */
const SHORT: Readonly<Record<AgeUnit, MessageKey>> = {
  now: 'format.age_now',
  seconds: 'format.age_seconds',
  minutes: 'format.age_minutes',
  hours: 'format.age_hours',
  days: 'format.age_days',
  date: 'format.age_date',
};

/** The moment to tell the age of, and the {@link ClockFormat} its full form uses. */
export type AgeProps = { readonly date: Date; readonly format: ClockFormat };

/** A semantic `<time>` element holding the age, dimmed. */
export function Age(props: AgeProps): JSX.Element {
  const locale = useLocale();
  const t = useT();
  const { unit, amount } = ageParts(props.date, useNow());
  const moment = formatMoment(locale, props.date, props.format);
  return (
    <time
      aria-label={t('format.age_spoken', { unit, n: amount, moment })}
      className={styles['clock']}
      dateTime={props.date.toISOString()}
      title={moment}
    >
      {t(SHORT[unit], { n: amount, date: formatDay(locale, props.date) })}
    </time>
  );
}
