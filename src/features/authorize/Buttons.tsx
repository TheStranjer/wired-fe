/**
 * The plain text button and the "line of text with a way out" the
 * authorization box is built from (WFE-168).
 */
import type { JSX } from 'react';

import styles from './AuthorizeBox.module.css';
import { useT } from '../../i18n/I18nProvider';

/** A plain text button. */
export function TextButton(props: {
  readonly label: string;
  readonly disabled?: boolean;
  readonly onClick: () => void;
}): JSX.Element {
  return (
    <button
      className={styles['button']}
      disabled={props.disabled ?? false}
      onClick={props.onClick}
      type="button"
    >
      {props.label}
    </button>
  );
}

/** A line of text with the way out under it. */
export function Closing(props: {
  readonly role: 'status' | 'alert';
  readonly text: string;
  readonly label?: string;
  readonly onClose: () => void;
}): JSX.Element {
  const t = useT();
  return (
    <>
      <p className={props.role === 'alert' ? styles['error'] : styles['line']} role={props.role}>
        {props.text}
      </p>
      <TextButton
        label={props.label ?? t('features.authorize.close_button')}
        onClick={() => {
          props.onClose();
        }}
      />
    </>
  );
}
