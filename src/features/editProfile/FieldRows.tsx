/**
 * The profile's name/value rows: each editable and removable, and a button
 * that adds one until the instance's maximum is reached.
 */

import type { JSX } from 'react';

import styles from './EditProfile.module.css';
import { type DraftField, withField, withNewField, withoutField } from './profileDraft';
import type { ProfileLimits } from '../../api/schemas/profileLimits';
import { useT } from '../../i18n/I18nProvider';

/** What the rows show and report. */
export type FieldRowsProps = {
  readonly fields: readonly DraftField[];
  readonly limits: ProfileLimits;
  readonly onChange: (fields: readonly DraftField[]) => void;
};

/** One row: its name, its value and its remove button. */
function FieldRow(
  props: FieldRowsProps & { readonly field: DraftField; readonly number: number },
): JSX.Element {
  const { field, fields, limits, number, onChange } = props;
  const t = useT();
  return (
    <div className={styles['row']}>
      <input
        aria-label={t('features.edit_profile.field_name', { number })}
        className={styles['input']}
        maxLength={limits.nameLength}
        onChange={(event) => {
          onChange(withField(fields, field.id, { name: event.target.value }));
        }}
        value={field.name}
      />
      <input
        aria-label={t('features.edit_profile.field_value', { number })}
        className={styles['input']}
        maxLength={limits.valueLength}
        onChange={(event) => {
          onChange(withField(fields, field.id, { value: event.target.value }));
        }}
        value={field.value}
      />
      <button
        aria-label={t('features.edit_profile.remove_field', { number })}
        className={styles['button']}
        onClick={() => {
          onChange(withoutField(fields, field.id));
        }}
        type="button"
      >
        ✕
      </button>
    </div>
  );
}

/** The rows and the add button. */
export function FieldRows(props: FieldRowsProps): JSX.Element {
  const { fields, limits, onChange } = props;
  const t = useT();
  return (
    <div className={styles['field']}>
      <span>{t('features.edit_profile.fields')}</span>
      {fields.map((field, index) => (
        <FieldRow key={field.id} {...props} field={field} number={index + 1} />
      ))}
      <button
        className={styles['button']}
        disabled={fields.length >= limits.maxFields}
        onClick={() => {
          onChange(withNewField(fields));
        }}
        type="button"
      >
        {t('features.edit_profile.add_field')}
      </button>
    </div>
  );
}
