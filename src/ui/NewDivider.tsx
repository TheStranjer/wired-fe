/**
 * The line above the posts that arrived while nobody was attending to the
 * window (decision 21): `── 3 new ──`. It scrolls with the content. The log it
 * sits in is live, so it is silenced: a growing count is not read out.
 */
import type { JSX } from 'react';

import styles from './NewDivider.module.css';
import { useT } from '../i18n/I18nProvider';

/** The "N new" divider of a scrollback. */
export function NewDivider(props: { readonly count: number }): JSX.Element {
  const t = useT();
  return (
    <div aria-live="off" className={styles['divider']}>
      <span aria-hidden="true">── </span>
      {t('views.new_divider', { count: props.count })}
      <span aria-hidden="true"> ──</span>
    </div>
  );
}
