/**
 * One list in the lists window: its title and the buttons to open it, rename
 * it, see its members and delete it. Renaming happens in the row; the delete
 * button's `/list delete` asks before anything is gone.
 */
import { useState } from 'react';
import type { JSX } from 'react';

import styles from './Lists.module.css';
import { TextForm } from './TextForm';
import type { ListLines } from './useListLines';
import type { List } from '../../api/schemas/list';
import { useT } from '../../i18n/I18nProvider';
import type { MessageKey } from '../../i18n/messages';

/** What a row shows and does. */
type ListRowProps = {
  readonly list: List;
  readonly run: ListLines['run'];
  readonly onMembers: () => void;
};

/** One button of a row, named with the list it acts on. */
function RowButton(props: {
  readonly text: MessageKey;
  readonly name: MessageKey;
  readonly title: string;
  readonly onClick: () => void;
}): JSX.Element {
  const t = useT();
  return (
    <button
      aria-label={t(props.name, { title: props.title })}
      className={styles['button']}
      onClick={() => {
        props.onClick();
      }}
      type="button"
    >
      {t(props.text)}
    </button>
  );
}

/** The field that gives the list a new title. */
function RenameForm(props: ListRowProps & { readonly onDone: () => void }): JSX.Element {
  const { list, run, onDone } = props;
  const t = useT();
  const rename = async (title: string): Promise<boolean> => {
    const done = await run(`/list rename ${list.id} ${title}`);
    if (done) {
      onDone();
    }
    return done;
  };
  return (
    <TextForm
      initial={list.title}
      label={t('features.lists.new_title_of', { title: list.title })}
      onSubmit={rename}
      submitLabel={t('features.lists.save')}
    >
      <button className={styles['button']} onClick={onDone} type="button">
        {t('features.lists.cancel')}
      </button>
    </TextForm>
  );
}

/** One list and its buttons. */
export function ListRow(props: ListRowProps): JSX.Element {
  const { list, run, onMembers } = props;
  const [renaming, setRenaming] = useState(false);
  const { id, title } = list;
  if (renaming) {
    return (
      <li>
        <RenameForm
          {...props}
          onDone={() => {
            setRenaming(false);
          }}
        />
      </li>
    );
  }
  return (
    <li className={styles['row']}>
      <span className={styles['title']}>{title}</span>
      <RowButton
        name="features.lists.open_label"
        onClick={() => void run(`/list open ${id}`)}
        text="features.lists.open"
        title={title}
      />
      <RowButton
        name="features.lists.rename_label"
        onClick={() => {
          setRenaming(true);
        }}
        text="features.lists.rename"
        title={title}
      />
      <RowButton
        name="features.lists.members_label"
        onClick={onMembers}
        text="features.lists.members"
        title={title}
      />
      <RowButton
        name="features.lists.delete_label"
        onClick={() => void run(`/list delete ${id}`)}
        text="features.lists.delete"
        title={title}
      />
    </li>
  );
}
