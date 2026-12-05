/**
 * The filters window's content (WFE-457): the account's filters, numbered as
 * `/filters remove #<n>` reads them, with the add form at the top, or the edit
 * form in the list's place, over the window's client messages.
 */

import { type JSX, useState } from 'react';

import { FilterForm } from './FilterForm';
import { FilterList } from './FilterList';
import styles from './Filters.module.css';
import { useFiltersWindow } from './useFiltersWindow';
import type { FilterV1 } from '../../api/schemas/filter';
import { useT } from '../../i18n/I18nProvider';
import { BufferView } from '../../views/BufferView';

/** What the form is open on: nothing, a new filter, or one being changed. */
type Editing = FilterV1 | 'new' | null;

/** The filters window {@link windowId}. */
export function FiltersWindow({ windowId }: { readonly windowId: string }): JSX.Element {
  const t = useT();
  const { title, filters, save, remove } = useFiltersWindow(windowId);
  const [editing, setEditing] = useState<Editing>(null);
  const close = (): void => {
    setEditing(null);
  };
  const edited = editing === 'new' ? null : editing;
  return (
    <div className={styles['window']}>
      {editing === null ? (
        <button
          className={styles['button']}
          onClick={() => {
            setEditing('new');
          }}
          type="button"
        >
          {t('features.filters.add')}
        </button>
      ) : (
        <FilterForm
          filter={edited}
          key={edited?.id ?? ''}
          onClose={close}
          onSave={async (input) => await save(edited, input)}
        />
      )}
      {edited === null ? (
        <FilterList filters={filters} onEdit={setEditing} onRemove={remove} />
      ) : null}
      <div className={styles['messages']}>
        <BufferView label={title} windowId={windowId} />
      </div>
    </div>
  );
}
