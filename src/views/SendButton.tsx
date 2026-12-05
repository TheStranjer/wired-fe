/**
 * The composer's send button: reads `send`, or `schedule` when a time is set.
 * A card window draws the `send` pixel glyph before the word, the `hourglass`
 * with `aria-busy` while a send is in flight (decision 20); an IRC-line window
 * reads `[ send ]`.
 */
import type { JSX } from 'react';

import styles from './Composer.module.css';
import controls from './ComposerControls.module.css';
import { useT } from '../i18n/I18nProvider';
import { Glyph } from '../ui/Glyph';

/** What the button shows and what a press does. */
type SendButtonProps = {
  readonly lines: boolean;
  readonly sending: boolean;
  /** A time to post at is set. */
  readonly timed: boolean;
  readonly disabled: boolean;
  readonly onClick: () => void;
};

/** The text button of an IRC-line window. */
function LineSend(props: SendButtonProps): JSX.Element {
  const t = useT();
  return (
    <button
      className={styles['send']}
      disabled={props.disabled}
      onClick={props.onClick}
      type="button"
    >
      {props.timed ? t('views.composer.schedule') : t('views.composer.send')}
    </button>
  );
}

/** Send the draft. */
export function SendButton(props: SendButtonProps): JSX.Element {
  const t = useT();
  if (props.lines) {
    return <LineSend {...props} />;
  }
  return (
    <button
      aria-busy={props.sending ? true : undefined}
      className={controls['send']}
      disabled={props.disabled}
      onClick={props.onClick}
      type="button"
    >
      <Glyph name={props.sending ? 'hourglass' : 'send'} />
      {props.timed ? t('views.composer.schedule_word') : t('views.composer.send_word')}
    </button>
  );
}
