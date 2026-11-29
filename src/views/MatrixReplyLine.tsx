/**
 * The line above a Matrix reply (WFE-385): "↳ replying to <name>: <excerpt>"
 * of the message it answers, a button that jumps to that message when the
 * room window holds it, and plain "↳ replying to a message" when it does not
 * (older than the timeline, or deleted).
 */
import type { JSX } from 'react';

import styles from './MatrixLineView.module.css';
import { useT } from '../i18n/I18nProvider';

/** The message a reply answers: its event id, and who wrote it and what it said when the window holds it. */
export type MatrixReply = {
  readonly eventId: string;
  readonly quoted: { readonly name: string; readonly excerpt: string } | null;
};

/** Props of {@link MatrixReplyLine}. */
type MatrixReplyLineProps = {
  readonly reply: MatrixReply;
  /** Called with the event id of the answered message when the reader clicks the line. */
  readonly onJump: (eventId: string) => void;
};

/** The reply line of one message. */
export function MatrixReplyLine(props: MatrixReplyLineProps): JSX.Element {
  const { reply, onJump } = props;
  const t = useT();
  if (reply.quoted === null) {
    return <span className={styles['marker']}>{t('views.matrix_line.replying_unknown')}</span>;
  }
  return (
    <button
      className={styles['replyLine']}
      onClick={() => {
        onJump(reply.eventId);
      }}
      type="button"
    >
      {t('views.matrix_line.replying', reply.quoted)}
    </button>
  );
}
