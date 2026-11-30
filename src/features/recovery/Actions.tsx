/**
 * The buttons of the recovery window (WFE-392): a row of plain buttons, each
 * with its own translated name, reachable with Tab and pressed with Enter or
 * Space. A button can be switched off, which keeps it in the row and out of
 * reach until its condition holds.
 */

import type { JSX } from 'react';

import styles from './Recovery.module.css';
import { useT } from '../../i18n/I18nProvider';
import type { MessageKey } from '../../i18n/messages';

/** One button: what it says, what pressing it does, and whether it can be pressed. */
export type ActionButton = {
  readonly label: MessageKey;
  readonly onPress: () => void;
  readonly disabled?: boolean;
};

/** The row of {@link buttons}. */
export function Actions(props: { readonly buttons: readonly ActionButton[] }): JSX.Element {
  const t = useT();
  return (
    <div className={styles['actions']}>
      {props.buttons.map(({ label, onPress, disabled }) => (
        <button
          key={label}
          type="button"
          className={styles['button']}
          disabled={disabled === true}
          onClick={onPress}
        >
          {t(label)}
        </button>
      ))}
    </div>
  );
}
