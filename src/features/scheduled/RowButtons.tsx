/** The buttons of a scheduled row (decision 25): reschedule and cancel. */

import type { JSX } from 'react';

import styles from './Scheduled.module.css';
import { useT } from '../../i18n/I18nProvider';

/** Whether the time field is open, and what each button does. */
type RowButtonsProps = {
  readonly moving: boolean;
  readonly onReschedule: () => void;
  readonly onCancel: () => void;
};

/** `Reschedule` opens or closes the time field; `Cancel` asks. */
export function RowButtons({ moving, onReschedule, onCancel }: RowButtonsProps): JSX.Element {
  const t = useT();
  return (
    <div className={styles['actions']}>
      <button
        aria-expanded={moving}
        className={styles['button']}
        onClick={() => {
          onReschedule();
        }}
        type="button"
      >
        {t('features.scheduled.reschedule')}
      </button>
      <button
        className={styles['button']}
        onClick={() => {
          onCancel();
        }}
        type="button"
      >
        {t('features.scheduled.cancel')}
      </button>
    </div>
  );
}
