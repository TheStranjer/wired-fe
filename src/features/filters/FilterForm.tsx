/**
 * The add and edit form of the filters window (WFE-457). What is missing shows
 * beside its field once Save was pressed; the instance's refusal shows under
 * the form.
 */

import { type JSX, useState } from 'react';

import { ContextBoxes } from './ContextBoxes';
import { draftOf, type FilterDraft, inputOf, isComplete } from './filterDraft';
import { FilterOptions } from './FilterOptions';
import styles from './Filters.module.css';
import type { FilterInput } from '../../api/endpoints/filters';
import type { FilterV1 } from '../../api/schemas/filter';
import { useT } from '../../i18n/I18nProvider';

/** The filter being changed (null: a new one), how to save, and how to leave. */
type FilterFormProps = {
  readonly filter: FilterV1 | null;
  /** Resolves to why the filter was refused, or null. */
  readonly onSave: (input: FilterInput) => Promise<string | null>;
  readonly onClose: () => void;
};

/** The form's state and its submission. */
function useFilterForm({ filter, onSave, onClose }: FilterFormProps) {
  const [draft, setDraft] = useState<FilterDraft>(() => draftOf(filter));
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);
  const submit = async (): Promise<void> => {
    setTried(true);
    if (!isComplete(draft)) {
      return;
    }
    setBusy(true);
    const refused = await onSave(inputOf(draft));
    setBusy(false);
    setRefusal(refused);
    if (refused === null) {
      onClose();
    }
  };
  const change = (patch: Partial<FilterDraft>): void => {
    setDraft((old) => ({ ...old, ...patch }));
  };
  return { draft, tried, busy, refusal, change, submit };
}

/** The phrase field, with what is wrong with it. */
function PhraseField(props: {
  readonly value: string;
  readonly missing: boolean;
  readonly onChange: (value: string) => void;
}): JSX.Element {
  const t = useT();
  return (
    <>
      <label className={styles['field']}>
        {t('features.filters.phrase')}
        <input
          aria-invalid={props.missing}
          className={styles['input']}
          onChange={(event) => {
            props.onChange(event.target.value);
          }}
          type="text"
          value={props.value}
        />
      </label>
      {props.missing ? (
        <p className={styles['error']} role="alert">
          {t('features.filters.phrase_required')}
        </p>
      ) : null}
    </>
  );
}

/** The form, open on {@link FilterFormProps.filter}. */
export function FilterForm(props: FilterFormProps): JSX.Element {
  const t = useT();
  const { draft, tried, busy, refusal, change, submit } = useFilterForm(props);
  return (
    <form
      aria-label={t(props.filter === null ? 'features.filters.add' : 'features.filters.edit_form')}
      className={styles['form']}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <PhraseField
        missing={tried && draft.phrase.trim() === ''}
        onChange={(phrase) => {
          change({ phrase });
        }}
        value={draft.phrase}
      />
      <ContextBoxes
        context={draft.context}
        missing={tried && draft.context.length === 0}
        onChange={(context) => {
          change({ context });
        }}
      />
      <FilterOptions draft={draft} expires={props.filter?.expires_at ?? null} onChange={change} />
      <div className={styles['actions']}>
        <button className={styles['button']} disabled={busy} type="submit">
          {t('features.filters.save')}
        </button>
        <button
          className={styles['button']}
          onClick={() => {
            props.onClose();
          }}
          type="button"
        >
          {t('features.filters.cancel')}
        </button>
      </div>
      {refusal === null ? null : (
        <p className={styles['error']} role="alert">
          {refusal}
        </p>
      )}
    </form>
  );
}
