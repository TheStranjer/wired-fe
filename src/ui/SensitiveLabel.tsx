/**
 * What the cover over sensitive media shows (decision 20): the hidden-media
 * pixel glyph and one word. The cover button around it carries the name.
 */
import type { JSX } from 'react';

import { Glyph } from './Glyph';
import styles from './SensitiveLabel.module.css';
import { useT } from '../i18n/I18nProvider';

/** The glyph and word of a sensitive-media cover. */
export function SensitiveLabel(): JSX.Element {
  const t = useT();
  return (
    <span className={styles['label']}>
      <Glyph name="mediaHidden" />
      {t('ui.sensitive_label.word')}
    </span>
  );
}
