/**
 * The composer's Schedule control (decision 24): a button with the hourglass
 * that opens a local date and time field, no earlier than allowed, and shows
 * the time picked beside the send button. Closing it drops the time.
 */

import { type JSX, useState } from 'react';

import styles from './Composer.module.css';
import { formatSchedule } from '../i18n/format';
import { useLocale, useT } from '../i18n/I18nProvider';
import { earliestSchedule, localInputValue } from '../lib/scheduleTime';
import { useAppState } from '../state/StateContext';
import { Glyph } from '../ui/Glyph';
import hourglass from '../ui/glyphs/hourglass.svg?raw';

/** The field's value, undefined while scheduling is off, and how it changes. */
type ScheduleControlProps = {
  readonly value: string | undefined;
  readonly onChange: (value: string | undefined) => void;
};

/** The earliest time the field offers, as of now. */
function earliestInput(): string {
  return localInputValue(earliestSchedule(new Date()));
}

/** The toggle, the time field while it is on, and the time once picked. */
export function ScheduleControl({ value, onChange }: ScheduleControlProps): JSX.Element {
  const t = useT();
  const locale = useLocale();
  const { clockFormat } = useAppState().settings;
  const [min, setMin] = useState(earliestInput);
  const open = value !== undefined;
  return (
    <>
      <button
        aria-label={t('views.schedule.toggle')}
        aria-pressed={open}
        className={styles['send']}
        onClick={() => {
          setMin(earliestInput());
          onChange(open ? undefined : '');
        }}
        title={t('views.schedule.toggle')}
        type="button"
      >
        <Glyph source={hourglass} />
      </button>
      {open ? (
        <input
          aria-label={t('views.schedule.time')}
          className={styles['select']}
          min={min}
          onChange={(event) => {
            onChange(event.target.value);
          }}
          onFocus={() => {
            setMin(earliestInput());
          }}
          type="datetime-local"
          value={value}
        />
      ) : null}
      {value === undefined || value === '' ? null : (
        <span className={styles['count']}>
          {formatSchedule(locale, new Date(value), clockFormat)}
        </span>
      )}
    </>
  );
}
