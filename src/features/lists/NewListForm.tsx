/**
 * The form that makes a list: its title and whose replies it shows, run as
 * `/list new <title> --replies <policy>`.
 */
import { useState } from 'react';
import type { JSX } from 'react';

import styles from './Lists.module.css';
import type { ListLines } from './useListLines';
import { REPLIES_POLICIES, type RepliesPolicy } from '../../api/schemas/list';
import { useT } from '../../i18n/I18nProvider';
import type { MessageKey } from '../../i18n/messages';

/** What each replies policy is called. */
const POLICY_LABELS: Record<RepliesPolicy, MessageKey> = {
  followed: 'features.lists.replies_followed',
  list: 'features.lists.replies_list',
  none: 'features.lists.replies_none',
};

/** The picker of a new list's replies policy. */
function RepliesSelect(props: {
  readonly value: string;
  readonly onChange: (value: string) => void;
}): JSX.Element {
  const t = useT();
  return (
    <label>
      {t('features.lists.replies_label')}{' '}
      <select
        className={styles['input']}
        onChange={(event) => {
          props.onChange(event.target.value);
        }}
        value={props.value}
      >
        {REPLIES_POLICIES.map((policy) => (
          <option key={policy} value={policy}>
            {t(POLICY_LABELS[policy])}
          </option>
        ))}
      </select>
    </label>
  );
}

/** The title field, the replies picker and the button that makes the list. */
export function NewListForm({ run }: { readonly run: ListLines['run'] }): JSX.Element {
  const t = useT();
  const [title, setTitle] = useState('');
  const [replies, setReplies] = useState<string>('list');
  const make = async (): Promise<void> => {
    const trimmed = title.trim();
    if (trimmed !== '' && (await run(`/list new ${trimmed} --replies ${replies}`))) {
      setTitle('');
    }
  };
  return (
    <form
      aria-label={t('features.lists.new_list')}
      className={styles['row']}
      onSubmit={(event) => {
        event.preventDefault();
        void make();
      }}
    >
      <input
        aria-label={t('features.lists.new_title')}
        className={styles['input']}
        onChange={(event) => {
          setTitle(event.target.value);
        }}
        placeholder={t('features.lists.new_title')}
        value={title}
      />
      <RepliesSelect onChange={setReplies} value={replies} />
      <button className={styles['button']} type="submit">
        {t('features.lists.create')}
      </button>
    </form>
  );
}
