/**
 * The report dialog (decision 24): categories when the instance has rules, the
 * posts to include, a comment with its counter, forwarding for a remote
 * account, then Cancel and Send. There is no form, so Enter in a field never
 * sends; Escape cancels. Presentational: what Send does belongs to the caller.
 */
import { useId } from 'react';
import type { JSX } from 'react';

import { CheckList } from './CheckList';
import { Overlay } from './Overlay';
import { ReportCategories } from './ReportCategories';
import styles from './ReportDialog.module.css';
import type { CheckOption, ReportDraft, ReportRule } from './reportTypes';
import { useT } from '../i18n/I18nProvider';
import { REPORT_COMMENT_LIMIT } from '../lib/report';

/** Props of {@link ReportDialog}. */
export type ReportDialogProps = {
  /** The reported account's `user@host`. */
  readonly handle: string;
  readonly rules: readonly ReportRule[];
  readonly posts: readonly CheckOption[];
  /** The domain of a remote account, null for a local one. */
  readonly remoteDomain: string | null;
  readonly draft: ReportDraft;
  readonly onChange: (patch: Partial<ReportDraft>) => void;
  readonly sending: boolean;
  /** Why the last send failed, or null. */
  readonly error: string | null;
  readonly onSend: () => void;
  readonly onCancel: () => void;
};

/** The comment and its counter. */
function Comment(props: Pick<ReportDialogProps, 'draft' | 'onChange'>): JSX.Element {
  const { draft, onChange } = props;
  const t = useT();
  const id = useId();
  const counterId = useId();
  return (
    <div className={styles['comment']}>
      <label htmlFor={id}>{t('ui.report_dialog.comment')}</label>
      <textarea
        aria-describedby={counterId}
        className={styles['text']}
        id={id}
        maxLength={REPORT_COMMENT_LIMIT}
        onChange={(event) => {
          onChange({ comment: event.target.value });
        }}
        rows={4}
        value={draft.comment}
      />
      <span className={styles['hint']} id={counterId}>
        {t('ui.report_dialog.counter', {
          used: String(draft.comment.length),
          max: String(REPORT_COMMENT_LIMIT),
        })}
      </span>
    </div>
  );
}

/** The posts and the forward box, each only when it has something to offer. */
function Extras(props: ReportDialogProps): JSX.Element {
  const { posts, draft, onChange, remoteDomain } = props;
  const t = useT();
  return (
    <>
      {posts.length === 0 ? null : (
        <CheckList
          checked={draft.posts}
          legend={t('ui.report_dialog.posts')}
          onChange={(checked) => {
            onChange({ posts: checked });
          }}
          options={posts}
        />
      )}
      <Comment draft={draft} onChange={onChange} />
      {remoteDomain === null ? null : (
        <label className={styles['choice']}>
          <input
            checked={draft.forward}
            onChange={(event) => {
              onChange({ forward: event.target.checked });
            }}
            type="checkbox"
          />
          {t('ui.report_dialog.forward', { domain: remoteDomain })}
        </label>
      )}
    </>
  );
}

/** Cancel first, then Send, with an hourglass while a send is under way. */
function Buttons(props: Pick<ReportDialogProps, 'sending' | 'onSend' | 'onCancel'>): JSX.Element {
  const { sending, onSend, onCancel } = props;
  const t = useT();
  return (
    <div className={styles['buttons']}>
      {sending ? (
        <span aria-label={t('ui.report_dialog.sending')} role="img">
          ⏳
        </span>
      ) : null}
      <button className={styles['button']} onClick={onCancel} type="button">
        {t('ui.report_dialog.cancel')}
      </button>
      {/* aria-disabled, not disabled: focus stays inside the box while sending. */}
      <button aria-disabled={sending} className={styles['button']} onClick={onSend} type="button">
        {t('ui.report_dialog.send')}
      </button>
    </div>
  );
}

/** The modal box that asks what to report. */
export function ReportDialog(props: ReportDialogProps): JSX.Element {
  const { handle, rules, draft, onChange, error } = props;
  const t = useT();
  const title = t('ui.report_dialog.title', { handle });
  return (
    <Overlay label={title} onClose={props.onCancel}>
      <h2 className={styles['title']}>{title}</h2>
      <div className={styles['fields']}>
        <ReportCategories draft={draft} onChange={onChange} rules={rules} />
        <Extras {...props} />
      </div>
      {error === null ? null : (
        <p className={styles['error']} role="alert">
          {error}
        </p>
      )}
      <Buttons onCancel={props.onCancel} onSend={props.onSend} sending={props.sending} />
    </Overlay>
  );
}
