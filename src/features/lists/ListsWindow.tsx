/**
 * The lists window: every list of the window's account with its buttons and
 * the form for a new one, or the members of one of them. The lists come from
 * the app state, so a `/list` command changes what is shown here too.
 */
import { useState } from 'react';
import type { JSX } from 'react';

import { ListRow } from './ListRow';
import styles from './Lists.module.css';
import { MembersView } from './MembersView';
import { NewListForm } from './NewListForm';
import { type ListLines, useListLines } from './useListLines';
import type { StoredAccount } from '../../accounts/accountStore';
import type { List } from '../../api/schemas/list';
import { useT } from '../../i18n/I18nProvider';
import { accountByKey } from '../../state/selectors';
import { useAppState } from '../../state/StateContext';
import { type ListsLoad, useLists } from '../../views/useLists';

/** Every list of the account, or why there is none to show yet, and the new-list form. */
function AllLists(
  props: ListsLoad & {
    readonly run: ListLines['run'];
    readonly onMembers: (list: List) => void;
  },
): JSX.Element {
  const { lists, error, run, onMembers } = props;
  const t = useT();
  const none = lists === null ? 'features.lists.loading' : 'features.lists.none';
  return (
    <>
      {error === null ? null : (
        <p className={styles['error']} role="alert">
          {error}
        </p>
      )}
      {lists === null || lists.length === 0 ? (
        <p className={styles['notice']}>{error === null ? t(none) : null}</p>
      ) : (
        <ul aria-label={t('features.lists.label')} className={styles['rows']}>
          {lists.map((list) => (
            <ListRow
              key={list.id}
              list={list}
              onMembers={() => {
                onMembers(list);
              }}
              run={run}
            />
          ))}
        </ul>
      )}
      <NewListForm run={run} />
    </>
  );
}

/** The window of one account. */
function AccountLists({ account }: { readonly account: StoredAccount }): JSX.Element {
  const t = useT();
  const load = useLists(account.key, true);
  const { run, refusal } = useListLines(account.handle);
  const [membersOf, setMembersOf] = useState<string | null>(null);
  const shown = load.lists?.find((list) => list.id === membersOf);
  return (
    <section aria-label={t('features.lists.label')} className={styles['window']}>
      {shown === undefined ? (
        <AllLists
          {...load}
          onMembers={(list) => {
            setMembersOf(list.id);
          }}
          run={run}
        />
      ) : (
        <MembersView
          accountKey={account.key}
          list={shown}
          onBack={() => {
            setMembersOf(null);
          }}
          run={run}
        />
      )}
      {refusal === null ? null : (
        <p className={styles['error']} role="alert">
          {refusal}
        </p>
      )}
    </section>
  );
}

/** The lists window {@link props.windowId}: its account's lists, or that there is no account. */
export function ListsWindow(props: { readonly windowId: string }): JSX.Element {
  const state = useAppState();
  const t = useT();
  const win = state.windows.windows.find((each) => each.id === props.windowId);
  const account = accountByKey(state, win?.ref.accountKey ?? null);
  return account === null ? (
    <p className={styles['notice']}>{t('features.lists.no_account')}</p>
  ) : (
    <AccountLists account={account} />
  );
}
