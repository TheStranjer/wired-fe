/**
 * The members of one list: each account with a Remove button, and a field that
 * takes an `@handle` and adds it. Both run the `/list` lines, and a refusal —
 * the server's 422 for an account that is not followed — shows under them.
 */
import type { JSX } from 'react';

import styles from './Lists.module.css';
import { TextForm } from './TextForm';
import type { ListLines } from './useListLines';
import { useMembers } from './useMembers';
import type { Account } from '../../api/schemas/account';
import type { List } from '../../api/schemas/list';
import { useT } from '../../i18n/I18nProvider';

/** What the view shows and does. */
type MembersViewProps = {
  readonly accountKey: string;
  readonly list: List;
  readonly run: ListLines['run'];
  readonly onBack: () => void;
};

/** One member and the button that takes them off the list. */
function MemberRow(props: {
  readonly member: Account;
  readonly onRemove: () => void;
}): JSX.Element {
  const t = useT();
  const { display_name: name, acct } = props.member;
  return (
    <li className={styles['row']}>
      <span className={styles['title']}>{`${name} @${acct}`}</span>
      <button
        aria-label={t('features.lists.remove_label', { acct })}
        className={styles['button']}
        onClick={() => {
          props.onRemove();
        }}
        type="button"
      >
        {t('features.lists.remove')}
      </button>
    </li>
  );
}

/** The member list, or why there is none to show yet. */
function MemberList(props: MembersViewProps): JSX.Element {
  const { accountKey, list, run } = props;
  const t = useT();
  const { members, error } = useMembers(accountKey, list.id);
  if (error !== null) {
    return (
      <p className={styles['error']} role="alert">
        {error}
      </p>
    );
  }
  if (members === null || members.length === 0) {
    const key = members === null ? 'features.lists.loading' : 'features.lists.no_members';
    return <p className={styles['notice']}>{t(key)}</p>;
  }
  return (
    <ul
      aria-label={t('features.lists.members_of', { title: list.title })}
      className={styles['rows']}
    >
      {members.map((member) => (
        <MemberRow
          key={member.id}
          member={member}
          onRemove={() => void run(`/list remove ${list.id} @${member.acct}`)}
        />
      ))}
    </ul>
  );
}

/** One list's members, the field that adds one and the way back. */
export function MembersView(props: MembersViewProps): JSX.Element {
  const { list, run, onBack } = props;
  const t = useT();
  const add = async (handle: string): Promise<boolean> =>
    await run(`/list add ${list.id} @${handle.replace(/^@/u, '')}`);
  return (
    <>
      <div className={styles['row']}>
        <h2 className={styles['title']}>{t('features.lists.members_of', { title: list.title })}</h2>
        <button className={styles['button']} onClick={onBack} type="button">
          {t('features.lists.back')}
        </button>
      </div>
      <MemberList {...props} />
      <TextForm
        label={t('features.lists.add_label')}
        onSubmit={add}
        submitLabel={t('features.lists.add')}
      />
    </>
  );
}
