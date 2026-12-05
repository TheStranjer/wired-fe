/**
 * The dim line above a box that restored an unsent draft (WFE-465), with the
 * button that throws it away. Presentational.
 */

import type { JSX } from 'react';

import styles from './RestoredNote.module.css';
import { useT } from '../i18n/I18nProvider';

/** The line; {@link mediaLost} adds that the attachments were not kept. */
export function RestoredNote(props: {
  readonly mediaLost: boolean;
  readonly onDiscard: () => void;
}): JSX.Element {
  const t = useT();
  return (
    <p className={styles['note']}>
      <span>{t('views.draft.restored')}</span>
      {props.mediaLost ? <span>{t('views.draft.media_lost')}</span> : null}
      <button className={styles['discard']} onClick={props.onDiscard} type="button">
        {t('views.draft.discard')}
      </button>
    </p>
  );
}
