/**
 * The joined members of a Matrix room, one row each (WFE-378): a presence dot,
 * the name to show for them (`displayNameFor`: display names that collide or
 * look like a user id carry the user id) and, when they set one, their status
 * message. The list is a labelled list; the dot names its state for screen
 * readers.
 */
import type { JSX } from 'react';

import styles from './MatrixMemberList.module.css';
import { useT } from '../i18n/I18nProvider';
import { joined, type MatrixMembers } from '../state/matrixMembers';
import { displayNameFor } from '../state/matrixMembersNames';
import { type MatrixPresenceMap, presenceFor } from '../state/matrixPresence';
import { PresenceDot } from '../ui/PresenceDot';

/** Props of {@link MatrixMemberList}. */
export type MatrixMemberListProps = {
  /** The room's members. */
  readonly members: MatrixMembers;
  /** The presence of each user the account has heard of. */
  readonly presence: MatrixPresenceMap;
};

/** The joined members with their presence dots and status messages. */
export function MatrixMemberList(props: MatrixMemberListProps): JSX.Element {
  const { members, presence } = props;
  const t = useT();
  return (
    <ul aria-label={t('views.matrix_member_list.label')} className={styles['list']}>
      {joined(members).map((userId) => {
        const { state, statusMsg } = presenceFor(presence, userId);
        return (
          <li className={styles['member']} key={userId}>
            <PresenceDot presence={state} />
            <span>{displayNameFor(members, userId)}</span>
            {statusMsg === undefined ? null : <span className={styles['status']}>{statusMsg}</span>}
          </li>
        );
      })}
    </ul>
  );
}
