/**
 * The "seen by N" mark under the reader's own last message in a room (WFE-377):
 * a small dim button saying how many other users have read it. Their names
 * are the button's description, and show beside it on hover and on keyboard
 * focus. Purely presentational.
 */

import { useId } from 'react';
import type { JSX } from 'react';

import styles from './RoomWindow.module.css';
import { useT } from '../../i18n/I18nProvider';

/** The mark for the users {@link names}. */
export function SeenByMark({ names }: { readonly names: readonly string[] }): JSX.Element {
  const t = useT();
  const namesId = useId();
  return (
    <div className={styles['seen']}>
      <button aria-describedby={namesId} className={styles['seenButton']} type="button">
        {t('features.room.seen_by', { count: names.length })}
      </button>
      <span className={styles['seenNames']} id={namesId}>
        {names.join(', ')}
      </span>
    </div>
  );
}
