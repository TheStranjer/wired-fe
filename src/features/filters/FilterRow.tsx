/** One filter of the filters window (WFE-457): what it does, and its two buttons. */

import type { JSX } from 'react';

import styles from './Filters.module.css';
import type { FilterV1 } from '../../api/schemas/filter';
import { useT } from '../../i18n/I18nProvider';
import type { Translate } from '../../i18n/messages';
import { formatDuration } from '../../lib/duration';
import { contextWords } from '../../state/filterChoices';

/** The filter, its row number, the current moment and what the buttons do. */
type FilterRowProps = {
  readonly filter: FilterV1;
  readonly number: number;
  readonly now: Date;
  readonly onEdit: () => void;
  readonly onRemove: () => void;
};

/** `expires in 3d`, `expired`, or null for a filter that never expires. */
function expiryWords(expiresAt: string | null, now: Date, t: Translate): string | null {
  if (expiresAt === null) {
    return null;
  }
  const seconds = Math.ceil((Date.parse(expiresAt) - now.getTime()) / 1000);
  return seconds > 0
    ? t('features.filters.expires_in', { time: formatDuration(seconds) })
    : t('features.filters.expired');
}

/** The numbered row of one filter. */
export function FilterRow({ filter, number, now, onEdit, onRemove }: FilterRowProps): JSX.Element {
  const t = useT();
  const { phrase } = filter;
  const details = [
    contextWords(filter.context),
    filter.whole_word ? t('features.filters.whole_word_mark') : null,
    filter.irreversible ? t('features.filters.drop_mark') : null,
    expiryWords(filter.expires_at, now, t),
  ].filter((part) => part !== null);
  return (
    <li className={styles['row']}>
      <p>
        {`${String(number)}. `}
        <strong>{phrase}</strong>
        {details.map((part) => ` · ${part}`).join('')}
      </p>
      <div className={styles['actions']}>
        <button
          aria-label={t('features.filters.edit_label', { phrase })}
          className={styles['button']}
          onClick={() => {
            onEdit();
          }}
          type="button"
        >
          {t('features.filters.edit')}
        </button>
        <button
          aria-label={t('features.filters.remove_label', { phrase })}
          className={styles['button']}
          onClick={() => {
            onRemove();
          }}
          type="button"
        >
          {t('features.filters.remove')}
        </button>
      </div>
    </li>
  );
}
