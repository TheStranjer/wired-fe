/**
 * The feed editor's lists of one account (decision 14): a menu of the
 * account's lists, those the feed reads ticked, and a chip with `[x]` for each
 * one read. The lists are fetched when the menu is first opened, or at once
 * when the draft already reads one, so its chip can show the title.
 */
import { useState } from 'react';
import type { JSX } from 'react';

import { type EditorDraft, listIdsOf, toggleSource } from './editorDraft';
import styles from './FeedEditor.module.css';
import type { StoredAccount } from '../../accounts/accountStore';
import { useT } from '../../i18n/I18nProvider';
import type { Translate } from '../../i18n/messages';
import { MenuButton, type MenuItem } from '../../ui/MenuButton';
import { type ListsLoad, useLists } from '../../views/useLists';

/** What the list picker of one account shows and does. */
type ListEditorProps = {
  readonly account: StoredAccount;
  readonly draft: EditorDraft;
  /** The draft the reader's change makes of it. */
  readonly onChange: (draft: EditorDraft) => void;
};

/** The menu's rows: one per list, ticked when read, or why there are none. */
function menuRows(
  { lists, error }: ListsLoad,
  chosen: readonly string[],
  t: Translate,
): readonly MenuItem[] {
  if (lists === null || lists.length === 0) {
    const none =
      lists === null ? 'features.feed_editor.lists_loading' : 'features.feed_editor.no_lists';
    return [{ id: 'note', label: error ?? t(none), disabled: true }];
  }
  return lists.map((list) => ({
    id: list.id,
    label: list.title,
    checked: chosen.includes(list.id),
  }));
}

/** One list the feed reads, with the button that stops reading it. */
function ListChip(props: {
  readonly name: string;
  readonly handle: string;
  readonly onRemove: () => void;
}): JSX.Element {
  const { name, handle } = props;
  const t = useT();
  return (
    <li>
      {`${name} `}
      <button
        aria-label={t('features.feed_editor.remove_list', { name, handle })}
        className={styles['button']}
        onClick={() => {
          props.onRemove();
        }}
        type="button"
      >
        [x]
      </button>
    </li>
  );
}

/** The menu of one account's lists and the chips of those the draft reads. */
export function ListEditor(props: ListEditorProps): JSX.Element {
  const { account, draft, onChange } = props;
  const { handle } = account;
  const t = useT();
  const chosen = listIdsOf(draft, account.key);
  const [opened, setOpened] = useState(false);
  const load = useLists(account.key, opened || chosen.length > 0);
  const toggle = (id: string): void => {
    onChange(toggleSource(draft, { accountKey: account.key, source: `list:${id}` }));
  };
  return (
    <div className={styles['tagRow']}>
      <MenuButton
        glyph={t('features.feed_editor.add_list', { handle })}
        items={menuRows(load, chosen, t)}
        label={t('features.feed_editor.add_list', { handle })}
        onOpen={() => {
          setOpened(true);
        }}
        onSelect={toggle}
      />
      <ul
        aria-label={t('features.feed_editor.lists_label', { handle })}
        className={styles['chips']}
      >
        {chosen.map((id) => (
          <ListChip
            handle={handle}
            key={id}
            name={load.lists?.find((list) => list.id === id)?.title ?? `list:${id}`}
            onRemove={() => {
              toggle(id);
            }}
          />
        ))}
      </ul>
    </div>
  );
}
