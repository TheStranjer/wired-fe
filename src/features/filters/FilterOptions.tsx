/** The whole word, drop and expiry fields of the filter form (WFE-457). */

import type { JSX } from 'react';

import { canDrop, type FilterDraft, KEEP, NEVER } from './filterDraft';
import styles from './Filters.module.css';
import { useT } from '../../i18n/I18nProvider';
import type { MessageKey } from '../../i18n/messages';

/** The words of each expiry choice, in the order they are offered. */
const EXPIRY_WORDS: readonly (readonly [string, MessageKey])[] = [
  [NEVER, 'features.filters.expiry.never'],
  ['30m', 'features.filters.expiry.half_hour'],
  ['1h', 'features.filters.expiry.hour'],
  ['6h', 'features.filters.expiry.six_hours'],
  ['12h', 'features.filters.expiry.twelve_hours'],
  ['1d', 'features.filters.expiry.day'],
  ['7d', 'features.filters.expiry.week'],
];

/** The fields, the filter's present expiry, and what a change does. */
type FilterOptionsProps = {
  readonly draft: FilterDraft;
  readonly expires: string | null;
  readonly onChange: (patch: Partial<FilterDraft>) => void;
};

/** One labelled checkbox. */
function Box(props: {
  readonly label: string;
  readonly checked: boolean;
  readonly disabled?: boolean;
  readonly onChange: (checked: boolean) => void;
}): JSX.Element {
  return (
    <label>
      <input
        checked={props.checked}
        disabled={props.disabled}
        onChange={(event) => {
          props.onChange(event.target.checked);
        }}
        type="checkbox"
      />
      {props.label}
    </label>
  );
}

/** The expiry select; a filter with an expiry can also keep it. */
function ExpirySelect({ draft, expires, onChange }: FilterOptionsProps): JSX.Element {
  const t = useT();
  const kept: readonly (readonly [string, MessageKey])[] =
    expires === null ? [] : [[KEEP, 'features.filters.expiry.keep']];
  return (
    <label className={styles['field']}>
      {t('features.filters.expiry_label')}
      <select
        className={styles['input']}
        onChange={(event) => {
          onChange({ expiry: event.target.value });
        }}
        value={draft.expiry}
      >
        {[...kept, ...EXPIRY_WORDS].map(([value, key]) => (
          <option key={value} value={value}>
            {t(key)}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Whole word, drop (home and notifications only) and the expiry. */
export function FilterOptions(props: FilterOptionsProps): JSX.Element {
  const t = useT();
  const { draft, onChange } = props;
  const droppable = canDrop(draft.context);
  return (
    <>
      <div className={styles['boxes']}>
        <Box
          checked={draft.wholeWord}
          label={t('features.filters.whole_word')}
          onChange={(wholeWord) => {
            onChange({ wholeWord });
          }}
        />
        <Box
          checked={draft.drop && droppable}
          disabled={!droppable}
          label={t('features.filters.drop')}
          onChange={(drop) => {
            onChange({ drop });
          }}
        />
      </div>
      <ExpirySelect {...props} />
    </>
  );
}
