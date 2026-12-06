/**
 * The list of a reply's recipients (WFE-478): a modal box (src/ui/Overlay) with
 * one checkbox per recipient, named by its acct and ticked where the reply is
 * addressed to it. Space, Enter or a click toggles one, every recipient —
 * the author too — can be unticked, Escape closes the box and focus goes back
 * to whatever held it before. Presentational: toggling and closing are the
 * caller's.
 */

import type { JSX, KeyboardEvent } from 'react';

import styles from './RecipientList.module.css';
import { useT } from '../../i18n/I18nProvider';
import type { Recipients } from '../../state/recipients';
import { isAddressed } from '../../state/recipientToggle';
import { Overlay } from '../../ui/Overlay';

/** What the list shows and reports. */
type RecipientListProps = {
  readonly recipients: Recipients;
  /** The acct whose box was toggled. */
  readonly onToggle: (acct: string) => void;
  /** Escape or `done`. */
  readonly onClose: () => void;
};

/** A checkbox already toggles with Space; this lets Enter do it too. */
function toggleOnEnter(event: KeyboardEvent<HTMLInputElement>, toggle: () => void): void {
  if (event.key === 'Enter') {
    event.preventDefault();
    toggle();
  }
}

/** The box listing every recipient of a reply with a checkbox each. */
export function RecipientList(props: RecipientListProps): JSX.Element {
  const { recipients, onToggle, onClose } = props;
  const t = useT();
  return (
    <Overlay label={t('features.composer.recipients_label')} onClose={onClose}>
      <ul className={styles['list']}>
        {recipients.all.map((acct) => (
          <li key={acct}>
            <label className={styles['row']}>
              <input
                checked={isAddressed(recipients, acct)}
                className={styles['box']}
                onChange={() => {
                  onToggle(acct);
                }}
                onKeyDown={(event) => {
                  toggleOnEnter(event, () => {
                    onToggle(acct);
                  });
                }}
                type="checkbox"
              />
              <span>{acct}</span>
            </label>
          </li>
        ))}
      </ul>
      <button className={styles['done']} onClick={onClose} type="button">
        {t('features.composer.recipients_done')}
      </button>
    </Overlay>
  );
}
