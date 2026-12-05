/**
 * The offer after a sent report (decision 27): mute or block the reported
 * account, or neither. "Not now" comes first, so the box opens on it and a
 * stray Enter does nothing; Escape does the same. Presentational.
 */
import type { JSX } from 'react';

import { Overlay } from './Overlay';
import styles from './ReportDialog.module.css';
import { useT } from '../i18n/I18nProvider';

/** Props of {@link ReportFollowUp}. */
export type ReportFollowUpProps = {
  /** The reported account's `user@host`. */
  readonly handle: string;
  /** Why the chosen action was refused, or null. */
  readonly error: string | null;
  readonly onMute: () => void;
  readonly onBlock: () => void;
  readonly onClose: () => void;
};

/** One button of the offer. */
function Choice(props: { readonly label: string; readonly onClick: () => void }): JSX.Element {
  return (
    <button className={styles['button']} onClick={props.onClick} type="button">
      {props.label}
    </button>
  );
}

/** The modal box that asks "Also mute or block?". */
export function ReportFollowUp(props: ReportFollowUpProps): JSX.Element {
  const { handle, error, onMute, onBlock, onClose } = props;
  const t = useT();
  const title = t('ui.report_follow_up.title', { handle });
  return (
    <Overlay label={title} onClose={onClose}>
      <h2 className={styles['title']}>{title}</h2>
      {error === null ? null : (
        <p className={styles['error']} role="alert">
          {error}
        </p>
      )}
      <div className={styles['buttons']}>
        <Choice label={t('ui.report_follow_up.not_now')} onClick={onClose} />
        <Choice label={t('ui.report_follow_up.mute')} onClick={onMute} />
        <Choice label={t('ui.report_follow_up.block')} onClick={onBlock} />
      </div>
    </Overlay>
  );
}
