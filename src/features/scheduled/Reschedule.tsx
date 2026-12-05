/**
 * The inline time field of a scheduled row (decision 25): it starts at the
 * time the post has, and saving hands the field's value on. Whether the time is
 * allowed is the command's to say; its refusal is shown by the row.
 */

import { type JSX, useState } from 'react';

import styles from './Scheduled.module.css';
import { useT } from '../../i18n/I18nProvider';
import { earliestSchedule, localInputValue } from '../../lib/scheduleTime';

/** The time the post has now, and what saving another does. */
type RescheduleProps = {
  readonly at: Date;
  readonly onSave: (value: string) => void;
};

/** A date and time field with its save button. */
export function Reschedule({ at, onSave }: RescheduleProps): JSX.Element {
  const t = useT();
  const [value, setValue] = useState(() => localInputValue(at));
  const [min] = useState(() => localInputValue(earliestSchedule(new Date())));
  return (
    <div className={styles['actions']}>
      <input
        aria-label={t('features.scheduled.move_time')}
        className={styles['time']}
        min={min}
        onChange={(event) => {
          setValue(event.target.value);
        }}
        type="datetime-local"
        value={value}
      />
      <button
        className={styles['button']}
        onClick={() => {
          onSave(value);
        }}
        type="button"
      >
        {t('features.scheduled.move_save')}
      </button>
    </div>
  );
}
