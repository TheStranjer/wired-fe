/**
 * The composer's content-warning line. A card window puts the `contentWarning`
 * pixel glyph before it as decoration, lit while the line holds text
 * (decision 20).
 */
import type { ChangeEvent, JSX } from 'react';

import styles from './Composer.module.css';
import controls from './ComposerControls.module.css';
import { useT } from '../i18n/I18nProvider';
import { Glyph } from '../ui/Glyph';

/** The warning, how it changes and which way the window draws. */
type WarningFieldProps = {
  readonly lines: boolean;
  readonly value: string;
  readonly onChange: (value: string) => void;
};

/** The labelled input, with its glyph in a card window. */
export function WarningField(props: WarningFieldProps): JSX.Element {
  const t = useT();
  const input = (
    <input
      aria-label={t('views.composer.content_warning')}
      className={styles['warning']}
      onChange={(event: ChangeEvent<HTMLInputElement>) => {
        props.onChange(event.target.value);
      }}
      type="text"
      value={props.value}
    />
  );
  if (props.lines) {
    return input;
  }
  return (
    <span className={controls['warningField']}>
      <span className={controls['mark']} data-on={props.value !== ''}>
        <Glyph name="contentWarning" />
      </span>
      {input}
    </span>
  );
}
