/**
 * A small modal that asks for one line of text (WFE-269): a title, a labelled
 * input focused as it opens, `OK` and `Cancel`. Enter submits, Escape cancels
 * (the {@link Overlay} gives focus back to what held it), and a blank value
 * disables `OK`. Suggestions, when given, are a listbox under the field in the
 * WAI-ARIA combobox pattern: the arrows move through them and Enter (or a
 * click) puts the one in focus into the field. A caller may refuse a value
 * (`problem`): the reason shows and `OK` waits (WFE-467). Presentational: where the
 * suggestions come from and what the answer does belong to the caller, which
 * hears every edit through `onChange` and answers with a new list.
 */
import { useId, useRef } from 'react';
import type { JSX } from 'react';

import { Overlay } from './Overlay';
import styles from './PromptDialog.module.css';
import { PromptField } from './PromptField';
import { SuggestionList } from './SuggestionList';
import { usePromptState } from './usePromptState';
import { useT } from '../i18n/I18nProvider';

/** What the dialog shows and reports. */
export type PromptDialogProps = {
  /** The dialog's accessible name and its visible heading, e.g. `Open profile`. */
  readonly title: string;
  /** The label of the input, e.g. `Pop out`. */
  readonly field: string;
  /** What the empty input hints at, e.g. `@user@instance`. */
  readonly placeholder: string;
  /** Words to offer under the input, best first; none when absent. */
  readonly suggestions?: readonly string[] | undefined;
  /** Called with the whole value after every edit, so the caller can refresh {@link suggestions}. */
  readonly onChange?: ((value: string) => void) | undefined;
  /** Why a value cannot be submitted, or null when it can; every non-blank one can when absent. */
  readonly problem?: ((value: string) => string | null) | undefined;
  /** Called with the value, as typed, when `OK` or Enter submits one that can be. */
  readonly onSubmit: (value: string) => void;
  /** Called when `Cancel` or Escape dismisses the dialog. */
  readonly onCancel: () => void;
};

/** Why {@link value} is refused; null for a blank one, which `OK` is already off for. */
function refusal(props: PromptDialogProps, value: string): string | null {
  return value.trim() === '' ? null : (props.problem?.(value) ?? null);
}

/** `OK` and `Cancel`. */
function Actions(props: {
  readonly disabled: boolean;
  readonly onOk: () => void;
  readonly onCancel: () => void;
}): JSX.Element {
  const t = useT();
  return (
    <div className={styles['actions']}>
      <button
        className={styles['button']}
        disabled={props.disabled}
        onClick={props.onOk}
        type="button"
      >
        {t('ui.prompt_dialog.ok')}
      </button>
      <button className={styles['button']} onClick={props.onCancel} type="button">
        {t('ui.prompt_dialog.cancel')}
      </button>
    </div>
  );
}

/** The dialog asking for one line of text. */
export function PromptDialog(props: PromptDialogProps): JSX.Element {
  const { title, field, placeholder, onSubmit, onCancel } = props;
  const t = useT();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const submit = (value: string): void => {
    if (refusal(props, value) === null) {
      onSubmit(value);
    }
  };
  const prompt = usePromptState(inputRef, props.suggestions ?? [], {
    onChange: props.onChange,
    onSubmit: submit,
  });
  const listId = useId();
  const problem = refusal(props, prompt.value);

  return (
    <Overlay label={title} onClose={onCancel}>
      <div className={styles['form']}>
        <p className={styles['title']}>{title}</p>
        <PromptField
          field={field}
          inputRef={inputRef}
          listId={listId}
          placeholder={placeholder}
          prompt={prompt}
        />
        <SuggestionList
          active={prompt.active}
          id={listId}
          label={t('ui.prompt_dialog.suggestions', { title })}
          onPick={prompt.accept}
          words={prompt.words}
        />
        {problem === null ? null : (
          <p aria-live="polite" className={styles['problem']}>
            {problem}
          </p>
        )}
        <Actions
          disabled={prompt.value.trim() === '' || problem !== null}
          onCancel={onCancel}
          onOk={() => {
            submit(prompt.value);
          }}
        />
      </div>
    </Overlay>
  );
}
