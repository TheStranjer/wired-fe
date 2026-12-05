/**
 * A labelled group of checkboxes: a `<fieldset>` under its `<legend>`, one
 * native checkbox per line, each with an optional hint. Texts are rendered as
 * plain text. The choice lives with the caller. Presentational.
 */
import { useId } from 'react';
import type { JSX } from 'react';

import styles from './ReportDialog.module.css';
import type { CheckOption } from './reportTypes';

/** Props of {@link CheckList}. */
export type CheckListProps = {
  readonly legend: string;
  readonly options: readonly CheckOption[];
  readonly checked: ReadonlySet<string>;
  /** Called with the ticked values after a change. */
  readonly onChange: (checked: ReadonlySet<string>) => void;
};

/** {@link checked} with {@link value} added when absent and removed when present. */
function toggled(checked: ReadonlySet<string>, value: string): ReadonlySet<string> {
  const next = new Set(checked);
  if (!next.delete(value)) {
    next.add(value);
  }
  return next;
}

/** One checkbox with its words, the hint describing it. */
function CheckRow(props: {
  readonly option: CheckOption;
  readonly checked: boolean;
  readonly onToggle: () => void;
}): JSX.Element {
  const { option, checked, onToggle } = props;
  const hintId = useId();
  const hint = option.hint ?? '';
  return (
    <div>
      <label className={styles['choice']}>
        <input
          aria-describedby={hint === '' ? undefined : hintId}
          checked={checked}
          onChange={onToggle}
          type="checkbox"
        />
        {option.label}
      </label>
      {hint === '' ? null : (
        <div className={styles['hint']} id={hintId}>
          {hint}
        </div>
      )}
    </div>
  );
}

/** The fieldset of checkboxes. */
export function CheckList(props: CheckListProps): JSX.Element {
  const { legend, options, checked, onChange } = props;
  return (
    <fieldset className={styles['group']}>
      <legend className={styles['legend']}>{legend}</legend>
      {options.map((option) => (
        <CheckRow
          checked={checked.has(option.value)}
          key={option.value}
          onToggle={() => {
            onChange(toggled(checked, option.value));
          }}
          option={option}
        />
      ))}
    </fieldset>
  );
}
