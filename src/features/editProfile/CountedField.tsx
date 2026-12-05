/**
 * A labelled text input or textarea with a `used/limit` counter. The counter
 * only warns: the instance is the judge, and not every limit is published.
 */

import { useId } from 'react';
import type { JSX } from 'react';

import styles from './EditProfile.module.css';

/** What a counted field shows and reports. */
export type CountedFieldProps = {
  readonly label: string;
  readonly value: string;
  readonly limit: number;
  readonly multiline?: boolean;
  readonly onChange: (value: string) => void;
};

/** The field and its counter. */
export function CountedField(props: CountedFieldProps): JSX.Element {
  const { label, value, limit, multiline = false, onChange } = props;
  const id = useId();
  const countId = useId();
  const used = Array.from(value).length;
  const Control = multiline ? 'textarea' : 'input';
  return (
    <div className={styles['field']}>
      <label htmlFor={id}>{label}</label>
      <Control
        aria-describedby={countId}
        className={styles['input']}
        id={id}
        onChange={(event) => {
          onChange(event.target.value);
        }}
        value={value}
      />
      <span className={used > limit ? styles['over'] : styles['counter']} id={countId}>
        {`${String(used)}/${String(limit)}`}
      </span>
    </div>
  );
}
