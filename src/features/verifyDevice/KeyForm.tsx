/**
 * The field where the recovery key is typed or pasted (WFE-396). What was typed
 * lives in this component's state only until it is submitted: submitting hands
 * it on and empties the field, so the key is held no longer than the operation
 * that uses it.
 */

import { type JSX, useState } from 'react';

import styles from './VerifyDevice.module.css';
import { useT } from '../../i18n/I18nProvider';
import type { MessageKey } from '../../i18n/messages';

/** The form: {@link props.problem} is what went wrong with the last try, if anything. */
export function KeyForm(props: {
  readonly problem: MessageKey | null;
  readonly onSubmit: (text: string) => void;
  readonly onBack: () => void;
}): JSX.Element {
  const t = useT();
  const [text, setText] = useState('');
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const typed = text;
        setText('');
        props.onSubmit(typed);
      }}
    >
      <label className={styles['label']}>
        {t('features.verify_device.key_label')}
        <input
          className={styles['input']}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
          }}
        />
      </label>
      {props.problem === null ? null : (
        <p role="alert" className={styles['problem']}>
          {t(props.problem)}
        </p>
      )}
      <div className={styles['actions']}>
        <button type="submit" className={styles['button']} disabled={text.trim() === ''}>
          {t('features.verify_device.unlock')}
        </button>
        <button type="button" className={styles['button']} onClick={props.onBack}>
          {t('features.verify_device.back')}
        </button>
      </div>
    </form>
  );
}
