/**
 * A yes/no question in the modal box (WFE-266): a title, a message and two
 * buttons. Cancel comes first so the box's focus lands on it and a stray Enter
 * destroys nothing; Escape cancels too. `danger` styles the confirm button with
 * the theme's error colour. An optional body slot (WFE-267) sits between the
 * message and the buttons; its first field, if any, takes the box's initial
 * focus instead of Cancel. A question whose yes destroys nothing may set
 * `confirmFirst`, which puts the confirm button first, with the focus.
 * Presentational: what confirming does belongs to
 * the caller, and so does closing the dialog afterwards.
 */
import type { JSX, ReactNode } from 'react';

import styles from './ConfirmDialog.module.css';
import { Overlay } from './Overlay';
import { useT } from '../i18n/I18nProvider';

/** What the dialog asks and what its answers do. */
export type ConfirmDialogProps = {
  /** The question, e.g. `Delete post [a4]?`; also the dialog's accessible name. */
  readonly title: string;
  /** What the answer means, shown under the title. */
  readonly message: string;
  /** The words on the confirm button, e.g. `Delete`. */
  readonly confirmLabel: string;
  /** The words on the cancel button; `Cancel` when absent. */
  readonly cancelLabel?: string;
  /** Whether confirming is destructive: the confirm button turns error-coloured. */
  readonly danger?: boolean;
  /** Whether the confirm button comes first and takes the focus. */
  readonly confirmFirst?: boolean;
  /** Optional body between the message and the buttons, e.g. a choice (WFE-267). */
  readonly children?: ReactNode;
  /** Called when the confirm button is pressed. */
  readonly onConfirm: () => void;
  /** Called by the cancel button and by Escape. */
  readonly onCancel: () => void;
};

/** The two answers, in the order asked for. */
function ConfirmButtons(props: {
  readonly cancelLabel: string;
  readonly confirmLabel: string;
  readonly confirmFirst: boolean;
  readonly danger: boolean;
  readonly onCancel: () => void;
  readonly onConfirm: () => void;
}): JSX.Element {
  const cancelButton = (
    <button
      className={styles['button']}
      key="cancel"
      onClick={() => {
        props.onCancel();
      }}
      type="button"
    >
      {props.cancelLabel}
    </button>
  );
  const confirmButton = (
    <button
      className={[styles['button'], props.danger ? styles['danger'] : undefined].join(' ')}
      key="confirm"
      onClick={() => {
        props.onConfirm();
      }}
      type="button"
    >
      {props.confirmLabel}
    </button>
  );
  return (
    <div className={styles['buttons']}>
      {props.confirmFirst ? [confirmButton, cancelButton] : [cancelButton, confirmButton]}
    </div>
  );
}

/** A modal confirmation with focus on its first button: cancel, unless `confirmFirst`. */
export function ConfirmDialog(props: ConfirmDialogProps): JSX.Element {
  const t = useT();
  const { title, message, confirmLabel, danger = false } = props;
  const cancelLabel = props.cancelLabel ?? t('ui.confirm_dialog.cancel');
  return (
    <Overlay label={title} onClose={props.onCancel}>
      <h2 className={styles['title']}>{title}</h2>
      <p className={styles['message']}>{message}</p>
      {props.children}
      <ConfirmButtons
        cancelLabel={cancelLabel}
        confirmFirst={props.confirmFirst === true}
        confirmLabel={confirmLabel}
        danger={danger}
        onCancel={props.onCancel}
        onConfirm={props.onConfirm}
      />
    </Overlay>
  );
}
