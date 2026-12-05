/**
 * The rows of the filters window (WFE-457), numbered from 1 in the instance's
 * order, and the question asked before one is removed.
 */

import { type JSX, useState } from 'react';
import { createPortal } from 'react-dom';

import { FilterRow } from './FilterRow';
import styles from './Filters.module.css';
import type { FilterV1 } from '../../api/schemas/filter';
import { useT } from '../../i18n/I18nProvider';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { useNow } from '../../ui/useNow';

/** The filters, and what a row's buttons lead to. */
type FilterListProps = {
  readonly filters: readonly FilterV1[] | undefined;
  readonly onEdit: (filter: FilterV1) => void;
  readonly onRemove: (filter: FilterV1) => void;
};

/** The confirmation, outside the pane so it covers the page. */
function RemoveDialog(props: {
  readonly phrase: string;
  readonly onConfirm: () => void;
  readonly onClose: () => void;
}): JSX.Element {
  const t = useT();
  return createPortal(
    <ConfirmDialog
      confirmLabel={t('features.filters.remove')}
      danger
      message={t('features.filters.remove_message')}
      onCancel={props.onClose}
      onConfirm={() => {
        props.onClose();
        props.onConfirm();
      }}
      title={t('features.filters.remove_title', { phrase: props.phrase })}
    />,
    document.body,
  );
}

/** The numbered list, or that there is nothing in it. */
export function FilterList({ filters, onEdit, onRemove }: FilterListProps): JSX.Element {
  const t = useT();
  const now = useNow();
  const [asking, setAsking] = useState<FilterV1 | null>(null);
  return (
    <>
      {filters?.length === 0 ? (
        <p className={styles['dim']}>{t('features.filters.empty')}</p>
      ) : null}
      <ol aria-label={t('features.filters.list_label')} className={styles['list']}>
        {filters?.map((filter, index) => (
          <FilterRow
            filter={filter}
            key={filter.id}
            now={now}
            number={index + 1}
            onEdit={() => {
              onEdit(filter);
            }}
            onRemove={() => {
              setAsking(filter);
            }}
          />
        ))}
      </ol>
      {asking === null ? null : (
        <RemoveDialog
          onClose={() => {
            setAsking(null);
          }}
          onConfirm={() => {
            onRemove(asking);
          }}
          phrase={asking.phrase}
        />
      )}
    </>
  );
}
