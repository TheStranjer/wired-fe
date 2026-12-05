/**
 * One labelled input of the scrobble form, with the `used/limit` counter or
 * the error that describes it underneath.
 */

import { useId } from 'react';
import type { JSX, KeyboardEvent } from 'react';

import styles from './Scrobble.module.css';

/** What a field shows and reports. */
type TrackFieldProps = {
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly onKeyDown: (event: KeyboardEvent) => void;
  readonly type?: 'url';
  readonly placeholder?: string;
  /** Why the value is refused; null or absent when it is fine. */
  readonly error?: string | null;
  /** The counter to show; null or absent shows none. */
  readonly count?: { readonly used: number; readonly limit: number } | null;
};

/** The field and what is said about it. */
export function TrackField(props: TrackFieldProps): JSX.Element {
  const { label, value, error = null, count = null } = props;
  const id = useId();
  const noteId = useId();
  const invalid = error !== null || (count !== null && count.used > count.limit);
  const note = count === null ? error : `${String(count.used)}/${String(count.limit)}`;
  return (
    <div className={styles['field']}>
      <label htmlFor={id}>{label}</label>
      <input
        aria-describedby={note === null ? undefined : noteId}
        aria-invalid={invalid}
        className={styles['input']}
        id={id}
        onChange={(event) => {
          props.onChange(event.target.value);
        }}
        onKeyDown={props.onKeyDown}
        placeholder={props.placeholder}
        type={props.type ?? 'text'}
        value={value}
      />
      {note === null ? null : (
        <span className={invalid ? styles['over'] : styles['counter']} id={noteId}>
          {note}
        </span>
      )}
    </div>
  );
}
