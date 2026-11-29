/**
 * The buttons of a verification window (WFE-399): a row of plain buttons, each
 * with its own translated name, reachable with Tab and pressed with Enter or
 * Space.
 */

import type { JSX } from 'react';

import styles from './VerificationWindow.module.css';
import { useT } from '../../i18n/I18nProvider';
import type { MessageKey } from '../../i18n/messages';

/** One button: what it says and what pressing it does. */
export type ActionButton = {
  readonly label: MessageKey;
  readonly onPress: () => void;
};

/** The row of {@link buttons}. */
export function Actions(props: { readonly buttons: readonly ActionButton[] }): JSX.Element {
  const t = useT();
  return (
    <div className={styles['actions']}>
      {props.buttons.map(({ label, onPress }) => (
        <button key={label} type="button" className={styles['button']} onClick={onPress}>
          {t(label)}
        </button>
      ))}
    </div>
  );
}
