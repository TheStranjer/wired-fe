/** The five context checkboxes of the filter form (WFE-457). */

import type { JSX } from 'react';

import { withContext } from './filterDraft';
import styles from './Filters.module.css';
import type { FilterContext } from '../../api/schemas/filter';
import { useT } from '../../i18n/I18nProvider';
import { contextWord, FILTER_CONTEXTS } from '../../state/filterChoices';

/** The checked contexts, whether none is a complaint, and what a change does. */
type ContextBoxesProps = {
  readonly context: readonly FilterContext[];
  readonly missing: boolean;
  readonly onChange: (context: readonly FilterContext[]) => void;
};

/** One checkbox per context. */
export function ContextBoxes({ context, missing, onChange }: ContextBoxesProps): JSX.Element {
  const t = useT();
  return (
    <fieldset className={styles['boxes']}>
      <legend>{t('features.filters.contexts')}</legend>
      {FILTER_CONTEXTS.map((one) => (
        <label key={one}>
          <input
            checked={context.includes(one)}
            onChange={(event) => {
              onChange(withContext(context, one, event.target.checked));
            }}
            type="checkbox"
          />
          {contextWord(one)}
        </label>
      ))}
      {missing ? (
        <p className={styles['error']} role="alert">
          {t('features.filters.context_required')}
        </p>
      ) : null}
    </fieldset>
  );
}
