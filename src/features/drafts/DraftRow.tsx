/**
 * One row of the drafts window (WFE-465): what the draft is for, its first 80
 * characters, its age, and the Open and Discard buttons. Presentational.
 */

import type { JSX, MouseEvent } from 'react';

import styles from './DraftsWindow.module.css';
import { useT } from '../../i18n/I18nProvider';
import type { Translate } from '../../i18n/messages';
import { formatDuration } from '../../lib/duration';
import { type SavedDraft, parseDraftContext } from '../../state/drafts';

/** How many characters of a draft a row shows. */
const EXCERPT_LENGTH = 80;

/** What the draft is for, in words. */
function contextLabel(draft: SavedDraft, t: Translate): string {
  const who = draft.to;
  switch (parseDraftContext(draft.context)?.kind) {
    case 'reply':
      return t('features.drafts.reply_to', { who });
    case 'quote':
      return t('features.drafts.quote_of', { who });
    case 'dm':
      return t('features.drafts.message_to', { who });
    case 'edit':
      return t('features.drafts.edit');
    case 'new':
    case undefined:
      return t('features.drafts.new_post');
  }
}

/** The row of {@link DraftRow.draft}, its age counted from `now`. */
export function DraftRow(props: {
  readonly draft: SavedDraft;
  readonly now: number;
  readonly onOpen: (click: MouseEvent) => void;
  readonly onDiscard: () => void;
}): JSX.Element {
  const { draft, now, onOpen, onDiscard } = props;
  const t = useT();
  const label = contextLabel(draft, t);
  const age = formatDuration(Math.max(0, Math.floor((now - draft.savedAt) / 1000)));
  return (
    <li className={styles['row']}>
      <span className={styles['context']}>{label}</span>
      <span className={styles['excerpt']}>
        {Array.from(draft.text).slice(0, EXCERPT_LENGTH).join('')}
      </span>
      <span className={styles['age']}>{t('features.drafts.age', { age })}</span>
      <button
        aria-label={t('features.drafts.open_label', { label })}
        className={styles['button']}
        onClick={onOpen}
        type="button"
      >
        {t('features.drafts.open')}
      </button>
      <button
        aria-label={t('features.drafts.discard_label', { label })}
        className={styles['button']}
        onClick={onDiscard}
        type="button"
      >
        {t('features.drafts.discard')}
      </button>
    </li>
  );
}
