/**
 * The one-field form of the lists window (renaming a list, adding a member): a
 * named input and its submit button, sent by Enter or a click. Blank text is
 * not sent.
 */
import { useState } from 'react';
import type { JSX, ReactNode } from 'react';

import styles from './Lists.module.css';

/** What the form is called and what sending it does. */
type TextFormProps = {
  /** The input's accessible name. */
  readonly label: string;
  readonly submitLabel: string;
  readonly initial?: string;
  /** Resolves to whether the text was taken; the input is then emptied. */
  readonly onSubmit: (text: string) => Promise<boolean>;
  /** Buttons after the submit one. */
  readonly children?: ReactNode;
};

/** A text input with its submit button. */
export function TextForm(props: TextFormProps): JSX.Element {
  const [text, setText] = useState(props.initial ?? '');
  const send = async (): Promise<void> => {
    const trimmed = text.trim();
    if (trimmed !== '' && (await props.onSubmit(trimmed))) {
      setText('');
    }
  };
  return (
    <form
      className={styles['row']}
      onSubmit={(event) => {
        event.preventDefault();
        void send();
      }}
    >
      <input
        aria-label={props.label}
        className={styles['input']}
        onChange={(event) => {
          setText(event.target.value);
        }}
        placeholder={props.label}
        value={text}
      />
      <button className={styles['button']} type="submit">
        {props.submitLabel}
      </button>
      {props.children}
    </form>
  );
}
