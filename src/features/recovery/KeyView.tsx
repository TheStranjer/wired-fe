/**
 * The recovery key, shown once (WFE-392): the key in groups of four, Copy and
 * Download, and a box the reader ticks to say it is saved. Close stays off
 * until it is ticked; the key is not stored anywhere that could show it again.
 */

import { type JSX, useState } from 'react';

import { Actions } from './Actions';
import styles from './Recovery.module.css';
import { copyKey, downloadKey } from './saveKey';
import { useT } from '../../i18n/I18nProvider';

/** The key {@link props.recoveryKey} and what to do with it; {@link props.onDone} runs once it is saved and Close is pressed. */
export function KeyView(props: {
  readonly recoveryKey: string;
  readonly onDone: () => void;
}): JSX.Element {
  const t = useT();
  const [saved, setSaved] = useState(false);
  const [note, setNote] = useState('');
  const copy = (): void => {
    void copyKey(props.recoveryKey).then((done) => {
      setNote(t(done ? 'features.recovery.copied' : 'features.recovery.copy_failed'));
    });
  };
  return (
    <>
      <p className={styles['line']}>{t('features.recovery.key_intro')}</p>
      <p className={styles['key']}>{props.recoveryKey}</p>
      <p role="status" className={styles['line']}>
        {note}
      </p>
      <Actions
        buttons={[
          { label: 'features.recovery.copy', onPress: copy },
          {
            label: 'features.recovery.download',
            onPress: () => {
              downloadKey(props.recoveryKey);
            },
          },
        ]}
      />
      <label className={styles['confirm']}>
        <input
          type="checkbox"
          checked={saved}
          onChange={(event) => {
            setSaved(event.target.checked);
          }}
        />
        {t('features.recovery.saved')}
      </label>
      <Actions
        buttons={[{ label: 'features.recovery.close', onPress: props.onDone, disabled: !saved }]}
      />
    </>
  );
}
