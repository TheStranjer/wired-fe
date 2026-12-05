/**
 * One labelled input of the scrobble form, with the `used/limit` counter, the
 * error or the hint that describes it underneath.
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
  /** Something worth checking about the value; null or absent says nothing. */
  readonly hint?: string | null;
};

/** One line under the input, and the id that ties it to it. */
type Note = { readonly id: string; readonly text: string; readonly bad: boolean };

/** The counter or error, then the hint: whichever of them {@link props} has. */
function useNotes(props: TrackFieldProps, invalid: boolean): readonly Note[] {
  const noteId = useId();
  const hintId = useId();
  const { error = null, count = null, hint = null } = props;
  const note = count === null ? error : `${String(count.used)}/${String(count.limit)}`;
  return [
    ...(note === null ? [] : [{ id: noteId, text: note, bad: invalid }]),
    ...(hint === null ? [] : [{ id: hintId, text: hint, bad: false }]),
  ];
}

/** The field and what is said about it. */
export function TrackField(props: TrackFieldProps): JSX.Element {
  const { label, value, error = null, count = null } = props;
  const id = useId();
  const invalid = error !== null || (count !== null && count.used > count.limit);
  const notes = useNotes(props, invalid);
  const described = notes.map((note) => note.id).join(' ');
  return (
    <div className={styles['field']}>
      <label htmlFor={id}>{label}</label>
      <input
        aria-describedby={described === '' ? undefined : described}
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
      {notes.map((note) => (
        <span className={note.bad ? styles['over'] : styles['counter']} id={note.id} key={note.id}>
          {note.text}
        </span>
      ))}
    </div>
  );
}
